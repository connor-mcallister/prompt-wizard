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
let geminiModelPattern = "^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$"
let idPattern = "^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$"
func today() -> String { let format = DateFormatter(); format.locale = Locale(identifier: "en_US_POSIX"); format.timeZone = TimeZone(secondsFromGMT: 0); format.dateFormat = "yyyy-MM-dd"; return format.string(from: Date()) }
func matches(_ value: String, _ expression: String) -> Bool { value.range(of: expression, options: .regularExpression) != nil }
func geminiModelId(_ model: String) -> String? {
  guard model.utf16.count <= 120, !model.contains("\r"), !model.contains("\n"), !model.contains("\0") else { return nil }
  let name = model.hasPrefix("models/") ? String(model.dropFirst(7)) : model
  guard let range = name.range(of: geminiModelPattern, options: .regularExpression), range.lowerBound == name.startIndex, range.upperBound == name.endIndex else { return nil }
  return name
}
func validProviderModel(_ provider: String, _ model: String) -> Bool {
  return ["openai", "gemini", "hicap"].contains(provider) && model.utf16.count <= 120 && matches(model, modelPattern)
    && (provider != "gemini" || geminiModelId(model) != nil)
}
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
    for c in state.connections { guard matches(c.id, idPattern), validProviderModel(c.provider, c.model), !c.label.isEmpty, c.label.utf16.count <= 60 else { throw Failure(code: "state_error") } }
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
  let providerIds = ["openai", "gemini", "hicap"]
  let provider = NSPopUpButton(frame: NSRect(x: 0, y: 0, width: 440, height: 25)); provider.addItems(withTitles: ["OpenAI (ChatGPT models)", "Google Gemini", "Hicap (multiple models)"]); provider.selectItem(at: previous.flatMap { providerIds.firstIndex(of: $0.provider) } ?? 0); provider.isEnabled = previous == nil
  let label = NSTextField(string: previous?.label ?? "My AI connection"), model = NSTextField(string: previous?.model ?? ""), key = NSSecureTextField(string: ""), limit = NSTextField(string: String(dailyLimit))
  for (title, field) in [("Service", provider as NSView), ("Connection name", label as NSView), ("Exact model ID from your service", model as NSView), (previous == nil ? "API key" : "Replacement key (blank keeps saved key)", key as NSView), ("Maximum attempts/day (UTC), 0–1000", limit as NSView)] {
    field.setAccessibilityLabel(title)
    stack.addArrangedSubview(NSTextField(labelWithString: title)); stack.addArrangedSubview(field); field.widthAnchor.constraint(equalToConstant: 440).isActive = true
  }
  alert.accessoryView = stack
  while true {
    guard alert.runModal() == .alertFirstButtonReturn else { throw Failure(code: "cancelled") }
    let secret = key.stringValue.trimmingCharacters(in: .whitespacesAndNewlines)
    guard providerIds.indices.contains(provider.indexOfSelectedItem) else { throw Failure(code: "invalid_request") }
    let selectedProvider = providerIds[provider.indexOfSelectedItem]
    guard !label.stringValue.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, label.stringValue.utf16.count <= 60, validProviderModel(selectedProvider, model.stringValue), secret.utf16.count <= 2048, !secret.contains("\n"), !secret.contains("\r"), !secret.contains("\0"), (previous != nil || !secret.isEmpty), let cap = Int(limit.stringValue), (0...1000).contains(cap) else { alert.informativeText = "Check the connection name, exact model ID, key and daily allowance (0–1000). Gemini accepts an ID or models/ID."; continue }
    let connection = Connection(id: previous?.id ?? UUID().uuidString.lowercased(), label: label.stringValue.trimmingCharacters(in: .whitespacesAndNewlines), provider: selectedProvider, model: model.stringValue)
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
  if provider == "gemini" {
    if let feedbackValue = body["promptFeedback"] {
      guard let feedback = feedbackValue as? [String: Any], feedback["blockReason"] == nil || feedback["blockReason"] as? String == "BLOCK_REASON_UNSPECIFIED" else { throw Failure(code: "malformed_response") }
    }
    guard let candidates = body["candidates"] as? [[String: Any]], candidates.count == 1,
      candidates[0]["finishReason"] as? String == "STOP", let content = candidates[0]["content"] as? [String: Any],
      content["role"] as? String == "model", let parts = content["parts"] as? [[String: Any]], !parts.isEmpty else { throw Failure(code: "malformed_response") }
    for part in parts {
      guard Set(part.keys).isSubset(of: ["text", "thought", "thoughtSignature"]), let value = part["text"] as? String else { throw Failure(code: "malformed_response") }
      if let thought = part["thought"] {
        guard let flag = thought as? NSNumber, CFGetTypeID(flag) == CFBooleanGetTypeID(), !flag.boolValue else { throw Failure(code: "malformed_response") }
      }
      if let signature = part["thoughtSignature"], !(signature is String) { throw Failure(code: "malformed_response") }
      // Signature metadata is never exposed as model feedback or retained.
      text += value; guard text.utf16.count <= 32000 else { throw Failure(code: "malformed_response") }
    }
  } else if provider == "hicap" {
    guard let choices = body["choices"] as? [[String: Any]], choices.count == 1, choices[0]["finish_reason"] as? String == "stop", let message = choices[0]["message"] as? [String: Any], message["refusal"] == nil || message["refusal"] is NSNull, let content = message["content"] as? String else { throw Failure(code: "malformed_response") }; text = content
  } else if provider == "openai" {
    guard body["status"] as? String == "completed", let output = body["output"] as? [[String: Any]] else { throw Failure(code: "malformed_response") }
    for item in output where item["type"] as? String == "message" {
      for part in item["content"] as? [[String: Any]] ?? [] {
        if ["refusal", "error"].contains(part["type"] as? String ?? "") { throw Failure(code: "malformed_response") }
        if part["type"] as? String == "output_text" { text += part["text"] as? String ?? "" }
      }
    }
  } else { throw Failure(code: "malformed_response") }
  guard !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, text.utf16.count <= 32000 else { throw Failure(code: "malformed_response") }; return text
}
struct ProviderRequest { let endpoint: String; let header: String; let prefix: String; let body: [String: Any] }
// Formatting never accepts a key or an arbitrary URL; secrets are added only
// to the fixed service header immediately before dispatch.
func buildProviderRequest(_ provider: String, _ model: String, _ input: [String: Any]) throws -> ProviderRequest {
  guard validProviderModel(provider, model) else { throw Failure(code: "invalid_request") }
  if provider == "gemini" {
    guard let name = geminiModelId(model) else { throw Failure(code: "invalid_request") }
    return ProviderRequest(endpoint: "https://generativelanguage.googleapis.com/v1beta/models/" + name + ":generateContent", header: "x-goog-api-key", prefix: "", body: [
      "systemInstruction": ["parts": [["text": input["system"]!]]],
      "contents": [["role": "user", "parts": [["text": input["input"]!]]]],
      "generationConfig": ["maxOutputTokens": input["maxOutputTokens"]!, "responseMimeType": "application/json"]
    ])
  }
  if provider == "openai" {
    return ProviderRequest(endpoint: "https://api.openai.com/v1/responses", header: "Authorization", prefix: "Bearer ", body: ["model": model, "instructions": input["system"]!, "input": input["input"]!, "max_output_tokens": input["maxOutputTokens"]!, "store": false])
  }
  return ProviderRequest(endpoint: "https://api.hicap.ai/v1/chat/completions", header: "api-key", prefix: "", body: ["model": model, "messages": [["role": "system", "content": input["system"]!], ["role": "user", "content": input["input"]!]], "max_tokens": input["maxOutputTokens"]!, "stream": false])
}
func send(_ connection: Connection, _ model: String, _ key: String, _ input: [String: Any]) throws -> [String: Any] {
  let plan = try buildProviderRequest(connection.provider, model, input)
  var request = URLRequest(url: URL(string: plan.endpoint)!, timeoutInterval: 90); request.httpMethod = "POST"; request.httpBody = try JSONSerialization.data(withJSONObject: plan.body); request.setValue("application/json", forHTTPHeaderField: "Content-Type")
  request.setValue(plan.prefix + key, forHTTPHeaderField: plan.header)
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
  if let served = result[connection.provider == "gemini" ? "modelVersion" : "model"] as? String, validProviderModel(connection.provider, served) { value["servedModel"] = served }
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
    guard validProviderModel(connection.provider, message["model"] as! String) else { throw Failure(code: "invalid_request") }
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
    var checks = 0
    func check(_ value: Bool) throws { guard value else { throw Failure(code: "self_test") }; checks += 1 }
    try validate(["version": 1, "id": "11111111-1111-1111-1111-111111111111", "action": "status"])
    let text = try extract(["status": "completed", "output": [["type": "message", "content": [["type": "output_text", "text": "hello"]]]]], "openai")
    try check(text == "hello")
    try check(validProviderModel("openai", "model/example-1") && validProviderModel("hicap", "model/example-1"))
    try check(validProviderModel("gemini", "gemini-fixture") && validProviderModel("gemini", "models/gemini-fixture"))
    try check(!validProviderModel("other", "gemini-fixture"))
    let input: [String: Any] = ["system": "A rule", "input": "A fictional prompt", "maxOutputTokens": 1600]
    for model in ["", "models/", "models/models/test", "../bad", "models/../bad", "gemini/other", "gemini:other", "gemini?key=bad", "gemini#bad", "gemini\n", "gemini\r", "gemini\0", "gemini\u{2028}", String(repeating: "x", count: 121)] {
      try check(!validProviderModel("gemini", model))
      var refused = false; do { _ = try buildProviderRequest("gemini", model, input) } catch { refused = true }; try check(refused)
    }
    let plan = try buildProviderRequest("gemini", "models/gemini-fixture", input)
    try check(plan.endpoint == "https://generativelanguage.googleapis.com/v1beta/models/gemini-fixture:generateContent" && plan.header == "x-goog-api-key" && plan.prefix.isEmpty)
    let instruction = plan.body["systemInstruction"] as? [String: Any], contents = plan.body["contents"] as? [[String: Any]], config = plan.body["generationConfig"] as? [String: Any]
    try check((instruction?["parts"] as? [[String: Any]])?.first?["text"] as? String == "A rule")
    try check(contents?.first?["role"] as? String == "user" && (contents?.first?["parts"] as? [[String: Any]])?.first?["text"] as? String == "A fictional prompt")
    try check(integer(config?["maxOutputTokens"]) == 1600 && config?["responseMimeType"] as? String == "application/json" && plan.body.count == 3 && config?.count == 2)
    let openai = try buildProviderRequest("openai", "model/example-1", input), hicap = try buildProviderRequest("hicap", "model/example-1", input)
    try check(openai.endpoint == "https://api.openai.com/v1/responses" && openai.header == "Authorization" && openai.prefix == "Bearer ")
    try check(hicap.endpoint == "https://api.hicap.ai/v1/chat/completions" && hicap.header == "api-key" && hicap.prefix.isEmpty)
    func gemini(_ reason: String, _ parts: [[String: Any]]) -> [String: Any] { return ["candidates": [["finishReason": reason, "content": ["role": "model", "parts": parts]]]] }
    let complete = gemini("STOP", [["text": "{\"ok\":"], ["text": "true}", "thought": false, "thoughtSignature": "opaque-fixture-signature"]])
    try check(try extract(complete, "gemini") == "{\"ok\":true}")
    var unspecified = complete; unspecified["promptFeedback"] = ["blockReason": "BLOCK_REASON_UNSPECIFIED"]
    try check(try extract(unspecified, "gemini") == "{\"ok\":true}")
    func reject(_ value: [String: Any]) throws { var refused = false; do { _ = try extract(value, "gemini") } catch { refused = true }; try check(refused) }
    try reject([:]); try reject(["candidates": []]); try reject(["candidates": [complete["candidates"]!, complete["candidates"]!]])
    for reason in ["MAX_TOKENS", "SAFETY", "RECITATION", "OTHER", ""] { try reject(gemini(reason, [["text": "partial"]])) }
    let invalidParts: [[String: Any]] = [["text": 2], ["text": "thought", "thought": true], ["text": "bad", "thought": 0], ["text": "bad", "thoughtSignature": 2], ["text": "tool", "functionCall": ["name": "ignored"]], ["inlineData": ["mimeType": "image/png"]], ["text": ""], ["text": String(repeating: "x", count: 32001)]]
    for part in invalidParts { try reject(gemini("STOP", [part])) }
    var blocked = complete; blocked["promptFeedback"] = ["blockReason": "SAFETY"]; try reject(blocked)
    var malformedFeedback = complete; malformedFeedback["promptFeedback"] = NSNull(); try reject(malformedFeedback)
    print("PASS \(checks) macOS companion pure validation/response checks; no state, credentials or network used."); return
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
