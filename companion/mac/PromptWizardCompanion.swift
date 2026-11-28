// Build locally on macOS with Swift command line tools. Uses Keychain directly,
// never a key-bearing process argument, shell command, browser field or log.
import Foundation
import AppKit
import Security
import Darwin

struct Failure: Error { let code: String }
struct Connection: Codable { var id: String; var label: String; var provider: String; var model: String }
struct Usage: Codable { var day: String; var used: Int; var limit: Int }
struct SavedState: Codable { var schemaVersion: Int = 1; var connections: [Connection] = []; var usage = Usage(day: today(), used: 0, limit: 20); var recent: [String] = [] }
let hostName = "org.promptwizard.companion"
let root = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Application Support/PromptWizardCompanion", isDirectory: true)
let stateFile = root.appendingPathComponent("state.json")
let manifestFile = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Application Support/Google/Chrome/NativeMessagingHosts/" + hostName + ".json")
let modelPattern = "^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$"
let idPattern = "^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$"
func today() -> String { let format = DateFormatter(); format.locale = Locale(identifier: "en_US_POSIX"); format.timeZone = TimeZone(secondsFromGMT: 0); format.dateFormat = "yyyy-MM-dd"; return format.string(from: Date()) }
func matches(_ value: String, _ expression: String) -> Bool { value.range(of: expression, options: .regularExpression) != nil }
func string(_ object: [String: Any], _ key: String, _ max: Int) throws -> String { guard let value = object[key] as? String, value.utf16.count <= max else { throw Failure(code: "invalid_request") }; return value }
func integer(_ value: Any?) -> Int? { guard let number = value as? NSNumber, CFGetTypeID(number) != CFBooleanGetTypeID(), number.doubleValue == Double(number.intValue) else { return nil }; return number.intValue }
func only(_ object: [String: Any], _ keys: Set<String>) throws { guard Set(object.keys).isSubset(of: keys) else { throw Failure(code: "invalid_request") } }
func validate(_ message: [String: Any]) throws {
  guard integer(message["version"]) == 1, matches(try string(message, "id", 36), idPattern) else { throw Failure(code: "invalid_request") }
  let action = try string(message, "action", 20)
  switch action {
  case "status": try only(message, ["version", "id", "action"])
  case "configure":
    try only(message, ["version", "id", "action", "connectionId"])
    if message["connectionId"] != nil { guard matches(try string(message, "connectionId", 36), idPattern) else { throw Failure(code: "invalid_request") } }
  case "remove":
    try only(message, ["version", "id", "action", "connectionId"])
    guard matches(try string(message, "connectionId", 36), idPattern) else { throw Failure(code: "invalid_request") }
  case "review":
    try only(message, ["version", "id", "action", "connectionId", "stage", "model", "request"])
    guard matches(try string(message, "connectionId", 36), idPattern), matches(try string(message, "model", 120), modelPattern), ["interpret", "suggest", "rewrite"].contains(try string(message, "stage", 20)), let request = message["request"] as? [String: Any] else { throw Failure(code: "invalid_request") }
    try only(request, ["system", "input", "maxOutputTokens", "policyVersion"])
    guard try string(request, "policyVersion", 8) == "1", !(try string(request, "system", 16000)).trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, !(try string(request, "input", 32000)).trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, let tokens = integer(request["maxOutputTokens"]), (128...1600).contains(tokens) else { throw Failure(code: "invalid_request") }
  default: throw Failure(code: "invalid_request")
  }
}
func readExactly(_ count: Int) throws -> Data {
  var result = Data()
  while result.count < count { let part = FileHandle.standardInput.readData(ofLength: count - result.count); guard !part.isEmpty else { throw Failure(code: "invalid_request") }; result.append(part) }
  return result
}
func readFrame() throws -> [String: Any]? {
  let initial = FileHandle.standardInput.readData(ofLength: 1); if initial.isEmpty { return nil }
  var header = initial; header.append(try readExactly(3)); let bytes = [UInt8](header)
  let count = UInt32(bytes[0]) | UInt32(bytes[1]) << 8 | UInt32(bytes[2]) << 16 | UInt32(bytes[3]) << 24
  guard count > 0 && count <= 196608 else { throw Failure(code: "invalid_request") }
  let body = try readExactly(Int(count)); guard let message = try JSONSerialization.jsonObject(with: body) as? [String: Any] else { throw Failure(code: "invalid_request") }; return message
}
func writeFrame(_ object: [String: Any]) throws {
  let body = try JSONSerialization.data(withJSONObject: object); guard body.count <= 196608 else { throw Failure(code: "malformed_response") }
  let count = UInt32(body.count); let header = Data([UInt8(count & 255), UInt8((count >> 8) & 255), UInt8((count >> 16) & 255), UInt8((count >> 24) & 255)])
  FileHandle.standardOutput.write(header); FileHandle.standardOutput.write(body)
}
func load() throws -> SavedState {
  if !FileManager.default.fileExists(atPath: stateFile.path) { return SavedState() }
  do {
    let data = try Data(contentsOf: stateFile); guard data.count <= 524288 else { throw Failure(code: "state_error") }
    var state = try JSONDecoder().decode(SavedState.self, from: data)
    guard state.schemaVersion == 1, state.connections.count <= 8, state.recent.count <= 1000, (0...1000).contains(state.usage.limit), state.usage.used >= 0, matches(state.usage.day, "^20[0-9]{2}-[0-9]{2}-[0-9]{2}$"), Set(state.connections.map { $0.id }).count == state.connections.count else { throw Failure(code: "state_error") }
    for c in state.connections { guard matches(c.id, idPattern), ["openai", "hicap"].contains(c.provider), matches(c.model, modelPattern), !c.label.isEmpty, c.label.utf16.count <= 60 else { throw Failure(code: "state_error") } }
    for id in state.recent { guard matches(id, idPattern) else { throw Failure(code: "state_error") } }
    if today() > state.usage.day { state.usage.day = today(); state.usage.used = 0 }
    return state
  } catch { throw Failure(code: "state_error") }
}
func save(_ state: SavedState) throws { do { try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700]); try JSONEncoder().encode(state).write(to: stateFile, options: .atomic) } catch { throw Failure(code: "save_error") } }
func remember(_ state: inout SavedState, _ id: String) { state.recent.append(id); if state.recent.count > 1000 { state.recent.removeFirst() } }
func status(_ state: SavedState) -> [String: Any] { return ["connections": state.connections.map { ["id": $0.id, "label": $0.label, "provider": $0.provider, "model": $0.model] }, "usage": ["day": state.usage.day, "used": state.usage.used, "limit": state.usage.limit], "policyVersion": "1"] }
func keyQuery(_ id: String) -> [String: Any] { return [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: hostName, kSecAttrAccount as String: id] }
func readKey(_ id: String) throws -> String {
  var query = keyQuery(id); query[kSecReturnData as String] = true; query[kSecMatchLimit as String] = kSecMatchLimitOne
  var result: CFTypeRef?; guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess, let data = result as? Data, data.count <= 8192, let key = String(data: data, encoding: .utf8), !key.isEmpty else { throw Failure(code: "missing_key") }; return key
}
func writeKey(_ id: String, _ key: String) throws {
  let query = keyQuery(id), data = Data(key.utf8)
  let update = SecItemUpdate(query as CFDictionary, [kSecValueData as String: data] as CFDictionary)
  if update == errSecItemNotFound { var add = query; add[kSecValueData as String] = data; add[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly; guard SecItemAdd(add as CFDictionary, nil) == errSecSuccess else { throw Failure(code: "credential_error") } }
  else if update != errSecSuccess { throw Failure(code: "credential_error") }
}
func deleteKey(_ id: String) throws { let result = SecItemDelete(keyQuery(id) as CFDictionary); if result != errSecSuccess && result != errSecItemNotFound { throw Failure(code: "credential_error") } }
func configure(_ previous: Connection?, _ dailyLimit: Int) throws -> (Connection, String, Int) {
  NSApplication.shared.setActivationPolicy(.accessory); NSApp.activate(ignoringOtherApps: true)
  let alert = NSAlert(); alert.messageText = "Save your API connection"; alert.informativeText = "Your key is saved in macOS Keychain. The extension does not receive it. Requests go directly to your selected service. Saving does not make a paid test request."
  alert.addButton(withTitle: "Save connection"); alert.addButton(withTitle: "Cancel")
  let stack = NSStackView(); stack.orientation = .vertical; stack.alignment = .leading; stack.spacing = 7; stack.frame = NSRect(x: 0, y: 0, width: 440, height: 290)
  let provider = NSPopUpButton(frame: NSRect(x: 0, y: 0, width: 440, height: 25)); provider.addItems(withTitles: ["OpenAI", "Hicap"]); provider.selectItem(at: previous?.provider == "hicap" ? 1 : 0); provider.isEnabled = previous == nil
  let label = NSTextField(string: previous?.label ?? "My AI connection"), model = NSTextField(string: previous?.model ?? ""), key = NSSecureTextField(string: ""), limit = NSTextField(string: String(dailyLimit))
  for (title, field) in [("Service", provider as NSView), ("Connection name", label as NSView), ("Exact model ID from your service", model as NSView), (previous == nil ? "API key" : "Replacement key (blank keeps saved key)", key as NSView), ("Maximum attempts/day (UTC), 0–1000", limit as NSView)] {
    stack.addArrangedSubview(NSTextField(labelWithString: title)); stack.addArrangedSubview(field); field.widthAnchor.constraint(equalToConstant: 440).isActive = true
  }
  alert.accessoryView = stack
  while true {
    guard alert.runModal() == .alertFirstButtonReturn else { throw Failure(code: "cancelled") }
    let secret = key.stringValue.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !label.stringValue.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, label.stringValue.utf16.count <= 60, matches(model.stringValue, modelPattern), secret.utf16.count <= 2048, !secret.contains("\n"), !secret.contains("\r"), !secret.contains("\0"), (previous != nil || !secret.isEmpty), let cap = Int(limit.stringValue), (0...1000).contains(cap) else { alert.informativeText = "Check the connection name, exact model ID, key and daily allowance (0–1000)."; continue }
    let connection = Connection(id: previous?.id ?? UUID().uuidString.lowercased(), label: label.stringValue.trimmingCharacters(in: .whitespacesAndNewlines), provider: provider.indexOfSelectedItem == 0 ? "openai" : "hicap", model: model.stringValue)
    key.stringValue = ""; return (connection, secret, cap)
  }
}
final class BoundedRequest: NSObject, URLSessionDataDelegate, URLSessionTaskDelegate {
  var data = Data(); var response: HTTPURLResponse?; var failed = false; let semaphore = DispatchSemaphore(value: 0)
  func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) { completionHandler(nil) }
  func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive response: URLResponse, completionHandler: @escaping (URLSession.ResponseDisposition) -> Void) { self.response = response as? HTTPURLResponse; if response.expectedContentLength > 262144 { failed = true; completionHandler(.cancel) } else { completionHandler(.allow) } }
  func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive data: Data) { if self.data.count + data.count > 262144 { failed = true; dataTask.cancel() } else { self.data.append(data) } }
  func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) { if error != nil { failed = true }; semaphore.signal() }
}
func extract(_ body: [String: Any], _ provider: String) throws -> String {
  var text = ""
  if provider == "hicap" {
    guard let choices = body["choices"] as? [[String: Any]], choices.count == 1, choices[0]["finish_reason"] as? String == "stop", let message = choices[0]["message"] as? [String: Any], message["refusal"] == nil || message["refusal"] is NSNull, let content = message["content"] as? String else { throw Failure(code: "malformed_response") }; text = content
  } else {
    guard body["status"] as? String == "completed", let output = body["output"] as? [[String: Any]] else { throw Failure(code: "malformed_response") }
    for item in output where item["type"] as? String == "message" {
      for part in item["content"] as? [[String: Any]] ?? [] {
        if ["refusal", "error"].contains(part["type"] as? String ?? "") { throw Failure(code: "malformed_response") }
        if part["type"] as? String == "output_text" { text += part["text"] as? String ?? "" }
      }
    }
  }
  guard !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, text.utf16.count <= 32000 else { throw Failure(code: "malformed_response") }; return text
}
func send(_ connection: Connection, _ model: String, _ key: String, _ input: [String: Any]) throws -> [String: Any] {
  let endpoint = connection.provider == "openai" ? "https://api.openai.com/v1/responses" : "https://api.hicap.ai/v1/chat/completions"
  let body: [String: Any] = connection.provider == "openai"
    ? ["model": model, "instructions": input["system"]!, "input": input["input"]!, "max_output_tokens": input["maxOutputTokens"]!, "store": false]
    : ["model": model, "messages": [["role": "system", "content": input["system"]!], ["role": "user", "content": input["input"]!]], "max_tokens": input["maxOutputTokens"]!, "stream": false]
  var request = URLRequest(url: URL(string: endpoint)!, timeoutInterval: 90); request.httpMethod = "POST"; request.httpBody = try JSONSerialization.data(withJSONObject: body); request.setValue("application/json", forHTTPHeaderField: "Content-Type")
  request.setValue(connection.provider == "openai" ? "Bearer " + key : key, forHTTPHeaderField: connection.provider == "openai" ? "Authorization" : "api-key")
  let delegate = BoundedRequest(), configuration = URLSessionConfiguration.ephemeral; configuration.httpShouldSetCookies = false; configuration.urlCache = nil; configuration.timeoutIntervalForRequest = 90; configuration.timeoutIntervalForResource = 90
  let session = URLSession(configuration: configuration, delegate: delegate, delegateQueue: nil); let task = session.dataTask(with: request); task.resume()
  defer { session.invalidateAndCancel() }
  guard delegate.semaphore.wait(timeout: .now() + 95) == .success else { task.cancel(); throw Failure(code: "timeout") }
  guard let response = delegate.response else { throw Failure(code: "provider_unavailable") }
  if response.statusCode == 401 || response.statusCode == 403 { throw Failure(code: "provider_auth") }
  if response.statusCode == 429 { throw Failure(code: "provider_limit") }
  if (400..<500).contains(response.statusCode) { throw Failure(code: "provider_request") }
  guard (200..<300).contains(response.statusCode), !delegate.failed, let result = try JSONSerialization.jsonObject(with: delegate.data) as? [String: Any] else { throw Failure(code: "provider_unavailable") }
  var value: [String: Any] = ["text": try extract(result, connection.provider), "provider": connection.provider, "model": model]
  if let served = result["model"] as? String, matches(served, modelPattern) { value["servedModel"] = served }
  return value
}
func locked<T>(_ action: () throws -> T) throws -> T {
  try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
  let fd = open(root.appendingPathComponent("operation.lock").path, O_CREAT | O_RDWR, 0o600); guard fd >= 0 else { throw Failure(code: "save_error") }; defer { close(fd) }
  guard flock(fd, LOCK_EX | LOCK_NB) == 0 else { throw Failure(code: "busy") }; defer { flock(fd, LOCK_UN) }
  return try action()
}
func dispatch(_ message: [String: Any]) throws -> [String: Any] {
  return try locked {
    var state = try load(); let action = message["action"] as! String, id = message["id"] as! String
    if action == "status" { return status(state) }
    if state.recent.contains(id) { throw Failure(code: "replayed") }
    if action == "configure" {
      let previous = state.connections.first { $0.id == message["connectionId"] as? String }
      guard (message["connectionId"] == nil || previous != nil), (previous != nil || state.connections.count < 8) else { throw Failure(code: "missing_connection") }
      let (connection, key, cap) = try configure(previous, state.usage.limit)
      if let index = state.connections.firstIndex(where: { $0.id == connection.id }) { state.connections[index] = connection } else { state.connections.append(connection) }
      state.usage.limit = cap; remember(&state, id); try save(state); if !key.isEmpty { try writeKey(connection.id, key) }; return status(state)
    }
    guard let connection = state.connections.first(where: { $0.id == message["connectionId"] as? String }) else { throw Failure(code: "missing_connection") }
    if action == "remove" { try deleteKey(connection.id); state.connections.removeAll { $0.id == connection.id }; remember(&state, id); try save(state); return status(state) }
    guard state.usage.used < state.usage.limit else { throw Failure(code: "limit") }
    let key = try readKey(connection.id); state.usage.used += 1; remember(&state, id); try save(state)
    var result = try send(connection, message["model"] as! String, key, message["request"] as! [String: Any]); result["usage"] = ["used": state.usage.used, "limit": state.usage.limit, "day": state.usage.day]; return result
  }
}
func errorMessage(_ code: String) -> String {
  return ["busy": "The companion is already working. Wait for that request to finish.", "cancelled": "Connection setup was cancelled. Nothing was sent.", "missing_connection": "That connection is unavailable. Connect the service again.", "missing_key": "The saved key is unavailable. Connect the service again.", "limit": "The daily request allowance has been reached. Offline review remains available.", "replayed": "This request was already submitted. Make a new preview before sending again.", "state_error": "The companion settings could not be read safely. No request was sent.", "save_error": "The companion could not save its settings safely. No request was sent.", "credential_error": "Keychain could not save or remove the key.", "provider_auth": "The service rejected the key or its permissions. Check the connection.", "provider_limit": "The service reported a usage or rate limit. Check its account dashboard.", "provider_request": "The service did not accept this model or request. Check the model ID and its supported API.", "timeout": "The request timed out. It may have been processed and charged; it was not retried.", "malformed_response": "The service returned an unsupported response. Your local draft remains available.", "provider_unavailable": "The service could not finish. Check the connection before sending again."][code] ?? "The companion could not finish. Your local draft remains available."
}
func main() throws {
  let args = Array(CommandLine.arguments.dropFirst())
  if args == ["--self-test"] {
    try validate(["version": 1, "id": "11111111-1111-1111-1111-111111111111", "action": "status"])
    let text = try extract(["status": "completed", "output": [["type": "message", "content": [["type": "output_text", "text": "hello"]]]]], "openai")
    guard text == "hello" else { throw Failure(code: "self_test") }
    print("PASS macOS companion pure validation/response checks; no state, credentials or network used."); return
  }
  if args.count == 2 && args[0] == "--register" {
    guard matches(args[1], "^[a-p]{32}$") else { throw Failure(code: "invalid_request") }
    try FileManager.default.createDirectory(at: manifestFile.deletingLastPathComponent(), withIntermediateDirectories: true)
    let manifest: [String: Any] = ["name": hostName, "description": "Prompt Wizard personal-key companion", "path": URL(fileURLWithPath: CommandLine.arguments[0]).standardizedFileURL.path, "type": "stdio", "allowed_origins": ["chrome-extension://" + args[1] + "/"]]
    try JSONSerialization.data(withJSONObject: manifest, options: .prettyPrinted).write(to: manifestFile, options: .atomic); return
  }
  if args == ["--forget-all"] {
    NSApplication.shared.setActivationPolicy(.accessory); NSApp.activate(ignoringOtherApps: true)
    let alert = NSAlert(); alert.messageText = "Remove all Prompt Wizard API connections?"; alert.informativeText = "Saved keys will be removed from Keychain. Provider accounts and keys at the service are unchanged."; alert.addButton(withTitle: "Remove saved connections"); alert.addButton(withTitle: "Cancel")
    guard alert.runModal() == .alertFirstButtonReturn else { exit(2) }
    try locked { var state = try load(); for connection in state.connections { try deleteKey(connection.id) }; state.connections.removeAll(); try save(state) }; try? FileManager.default.removeItem(at: manifestFile); return
  }
  guard let origin = args.first, matches(origin, "^chrome-extension://[a-p]{32}/$"), let manifest = try JSONSerialization.jsonObject(with: Data(contentsOf: manifestFile)) as? [String: Any], let origins = manifest["allowed_origins"] as? [String], origins == [origin] else { throw Failure(code: "invalid_request") }
  while let message = try readFrame() {
    let id = (message["id"] as? String).flatMap { matches($0, idPattern) ? $0 : nil } ?? ""
    do { try validate(message); try writeFrame(["version": 1, "id": id, "ok": true, "data": dispatch(message)]) }
    catch { let code = (error as? Failure)?.code ?? "helper_error"; try writeFrame(["version": 1, "id": id, "ok": false, "error": ["code": code, "message": errorMessage(code)]]) }
  }
}
do { try main() } catch { exit(1) }
