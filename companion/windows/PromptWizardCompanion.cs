// Personal-key native host. Secrets are entered here and held by Windows Credential Manager.
// No HTTP listener, arbitrary endpoint, shell execution, telemetry or request logging.
using System;
using System.Collections;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Security.Principal;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;

namespace PromptWizard {
  public sealed class SafeError : Exception {
    public readonly string Code;
    public SafeError(string code, string message) : base(message) { Code = code; }
  }
  public sealed class Connection {
    public string id { get; set; }
    public string label { get; set; }
    public string provider { get; set; }
    public string model { get; set; }
  }
  public sealed class Usage {
    public string day { get; set; }
    public int used { get; set; }
    public int limit { get; set; }
  }
  public sealed class State {
    public int schemaVersion { get; set; }
    public List<Connection> connections { get; set; }
    public Usage usage { get; set; }
    public List<string> recent { get; set; }
  }
  public static class Host {
    const int MaxFrame = 196608;
    const int MaxResponse = 262144;
    const string Policy = "1";
    static readonly Regex ModelPattern = new Regex("^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$", RegexOptions.CultureInvariant);
    static readonly Regex GeminiModelPattern = new Regex("^[A-Za-z0-9][A-Za-z0-9._-]{0,119}\\z", RegexOptions.CultureInvariant);
    static readonly Regex IdPattern = new Regex("^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$", RegexOptions.CultureInvariant);
    static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = MaxFrame, RecursionLimit = 32 };
    static string DataDirectory { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PromptWizardCompanion"); } }
    static string StatePath { get { return Path.Combine(DataDirectory, "state.json"); } }
    static object Status(State state) { return new { connections = state.connections, usage = state.usage, policyVersion = Policy }; }
    static string Today() { return DateTime.UtcNow.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture); }
    static State EmptyState() { return new State { schemaVersion = 1, connections = new List<Connection>(), usage = new Usage { day = Today(), used = 0, limit = 20 }, recent = new List<string>() }; }

    static string GeminiModelId(string model) {
      if (model == null || model.Length > 120 || model.IndexOfAny(new[] { '\r', '\n', '\0' }) >= 0) return null;
      string name = model.StartsWith("models/", StringComparison.Ordinal) ? model.Substring(7) : model;
      return GeminiModelPattern.IsMatch(name) ? name : null;
    }
    public static bool IsProviderModelValid(string provider, string model) {
      return (provider == "openai" || provider == "hicap" || provider == "gemini")
        && model != null && model.Length <= 120 && ModelPattern.IsMatch(model)
        && (provider != "gemini" || GeminiModelId(model) != null);
    }

    [STAThread]
    public static int Main(string[] args) {
      // This path only exercises pure validation/framing; it does not read credentials or write state.
      if (args.Length == 1 && args[0] == "--self-test") return SelfTest();
      if (args.Length == 1 && args[0] == "--forget-all") {
        try {
          Application.EnableVisualStyles();
          if (MessageBox.Show("Remove all API keys saved by Prompt Wizard on this computer? Provider accounts and keys on the service itself will not be deleted.", "Remove Prompt Wizard API connections", MessageBoxButtons.OKCancel, MessageBoxIcon.Question) != DialogResult.OK) return 2;
          using (var mutex = new Mutex(false, "Local\\PromptWizard.Companion." + WindowsIdentity.GetCurrent().User.Value.Replace('-', '_'))) {
            bool owns = false;
            try {
              try { owns = mutex.WaitOne(0); } catch (AbandonedMutexException) { owns = true; }
              if (!owns) throw Error("busy");
              State state = LoadState(); foreach (var connection in state.connections) Credentials.Delete(connection.id);
              state.connections.Clear(); SaveState(state);
            } finally { if (owns) mutex.ReleaseMutex(); }
          }
          return 0;
        } catch { MessageBox.Show("The saved connections could not be removed. Close active requests and try again. If the settings are damaged, remove PromptWizard/Api entries through Windows Credential Manager.", "Connections remain saved"); return 1; }
      }
      try {
        ValidateOrigin(args);
        ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
        using (Stream input = Console.OpenStandardInput()) using (Stream output = Console.OpenStandardOutput()) {
          while (true) {
            string frame = ReadFrame(input); if (frame == null) break;
            string id = "";
            object response;
            try {
              var message = Json.DeserializeObject(frame) as Dictionary<string, object>;
              id = ReadString(message, "id", 36);
              ValidateMessage(message);
              using (var mutex = new Mutex(false, "Local\\PromptWizard.Companion." + WindowsIdentity.GetCurrent().User.Value.Replace('-', '_'))) {
                bool owns = false;
                try {
                  try { owns = mutex.WaitOne(0); } catch (AbandonedMutexException) { owns = true; }
                  if (!owns) throw Error("busy");
                  response = new { version = 1, id = id, ok = true, data = Dispatch(message) };
                } finally { if (owns) mutex.ReleaseMutex(); }
              }
            } catch (SafeError error) { response = new { version = 1, id = id, ok = false, error = new { code = error.Code, message = error.Message } }; }
              catch { response = new { version = 1, id = id, ok = false, error = new { code = "helper_error", message = "The companion could not finish. Your local draft remains available." } }; }
            WriteFrame(output, Json.Serialize(response));
          }
        }
        return 0;
      } catch { return 1; } // Never print exception text or credential-bearing provider responses.
    }
    static SafeError Error(string code) {
      var messages = new Dictionary<string, string> {
        { "invalid_request", "This request is not supported. Preview it again before sending." },
        { "busy", "The companion is already working. Wait for that request to finish." },
        { "cancelled", "Connection setup was cancelled. Nothing was sent." },
        { "missing_connection", "That connection is unavailable. Connect the service again." },
        { "missing_key", "The saved key is unavailable. Connect the service again." },
        { "limit", "The daily request allowance has been reached. Offline review remains available." },
        { "replayed", "This request was already submitted. Make a new preview before sending again." },
        { "state_error", "The companion settings could not be read safely. No request was sent." },
        { "save_error", "The companion could not save its settings safely. No request was sent." },
        { "credential_error", "Windows could not save or remove the key. No key was returned to the extension." },
        { "provider_auth", "The service rejected the key or its permissions. Check the connection." },
        { "provider_limit", "The service reported a usage or rate limit. Check its account dashboard." },
        { "provider_request", "The service did not accept this model or request. Check the model ID and its supported API." },
        { "provider_unavailable", "The service could not finish. Check the connection before sending again." },
        { "timeout", "The request timed out. It may have been processed and charged; it was not retried." },
        { "malformed_response", "The service returned an unsupported response. Your local draft remains available." },
      };
      return new SafeError(code, messages.ContainsKey(code) ? messages[code] : messages["invalid_request"]);
    }
    static void ValidateOrigin(string[] args) {
      if (args.Length < 1 || !Regex.IsMatch(args[0], "^chrome-extension://[a-p]{32}/$")) throw Error("invalid_request");
      string manifestPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "org.promptwizard.companion.json");
      var manifest = Json.DeserializeObject(File.ReadAllText(manifestPath, Encoding.UTF8)) as Dictionary<string, object>;
      var origins = manifest != null && manifest.ContainsKey("allowed_origins") ? manifest["allowed_origins"] as object[] : null;
      if (origins == null || origins.Length != 1 || !String.Equals(origins[0] as string, args[0], StringComparison.Ordinal)) throw Error("invalid_request");
    }
    public static string ReadFrame(Stream stream) {
      var header = new byte[4]; int read = stream.Read(header, 0, 4);
      if (read == 0) return null;
      while (read < 4) { int count = stream.Read(header, read, 4 - read); if (count == 0) throw Error("invalid_request"); read += count; }
      uint length = (uint)(header[0] | header[1] << 8 | header[2] << 16 | header[3] << 24);
      if (length == 0 || length > MaxFrame) throw Error("invalid_request");
      var buffer = new byte[(int)length]; read = 0;
      while (read < buffer.Length) { int count = stream.Read(buffer, read, buffer.Length - read); if (count == 0) throw Error("invalid_request"); read += count; }
      return new UTF8Encoding(false, true).GetString(buffer);
    }
    public static void WriteFrame(Stream stream, string value) {
      byte[] bytes = Encoding.UTF8.GetBytes(value); if (bytes.Length > MaxFrame) throw Error("malformed_response");
      int length = bytes.Length; stream.Write(new byte[] { (byte)length, (byte)(length >> 8), (byte)(length >> 16), (byte)(length >> 24) }, 0, 4);
      stream.Write(bytes, 0, bytes.Length); stream.Flush();
    }
    static string ReadString(Dictionary<string, object> message, string key, int maximum) {
      if (message == null || !message.ContainsKey(key) || !(message[key] is string)) throw Error("invalid_request");
      string value = (string)message[key]; if (value.Length > maximum) throw Error("invalid_request"); return value;
    }
    static void Only(Dictionary<string, object> value, params string[] keys) {
      if (value == null) throw Error("invalid_request");
      var allowed = new HashSet<string>(keys);
      foreach (string key in value.Keys) if (!allowed.Contains(key)) throw Error("invalid_request");
    }
    public static void ValidateMessage(Dictionary<string, object> message) {
      if (message == null || !message.ContainsKey("version") || !(message["version"] is int) || (int)message["version"] != 1) throw Error("invalid_request");
      if (!IdPattern.IsMatch(ReadString(message, "id", 36))) throw Error("invalid_request");
      string action = ReadString(message, "action", 20);
      if (action == "status") Only(message, "version", "id", "action");
      else if (action == "configure") { Only(message, "version", "id", "action", "connectionId"); if (message.ContainsKey("connectionId") && !IdPattern.IsMatch(ReadString(message, "connectionId", 36))) throw Error("invalid_request"); }
      else if (action == "remove") { Only(message, "version", "id", "action", "connectionId"); if (!IdPattern.IsMatch(ReadString(message, "connectionId", 36))) throw Error("invalid_request"); }
      else if (action == "review") {
        Only(message, "version", "id", "action", "connectionId", "model", "stage", "request");
        if (!IdPattern.IsMatch(ReadString(message, "connectionId", 36)) || !ModelPattern.IsMatch(ReadString(message, "model", 120))) throw Error("invalid_request");
        string stage = ReadString(message, "stage", 20); if (stage != "interpret" && stage != "suggest" && stage != "rewrite") throw Error("invalid_request");
        var request = message.ContainsKey("request") ? message["request"] as Dictionary<string, object> : null;
        Only(request, "system", "input", "maxOutputTokens", "policyVersion");
        if (ReadString(request, "policyVersion", 8) != Policy || String.IsNullOrWhiteSpace(ReadString(request, "system", 16000)) || String.IsNullOrWhiteSpace(ReadString(request, "input", 32000))) throw Error("invalid_request");
        if (!request.ContainsKey("maxOutputTokens") || !(request["maxOutputTokens"] is int) || (int)request["maxOutputTokens"] < 128 || (int)request["maxOutputTokens"] > 1600) throw Error("invalid_request");
      } else throw Error("invalid_request");
    }
    static State LoadState() {
      if (!File.Exists(StatePath)) return EmptyState();
      try {
        var info = new FileInfo(StatePath); if (info.Length > 524288) throw Error("state_error");
        State state = Json.Deserialize<State>(File.ReadAllText(StatePath, Encoding.UTF8));
        if (state == null || state.schemaVersion != 1 || state.connections == null || state.connections.Count > 8 || state.usage == null || state.recent == null || state.recent.Count > 1000 || state.usage.used < 0 || state.usage.limit < 0 || state.usage.limit > 1000 || !Regex.IsMatch(state.usage.day ?? "", "^20[0-9]{2}-[0-9]{2}-[0-9]{2}$")) throw Error("state_error");
        var ids = new HashSet<string>();
        foreach (var c in state.connections) if (c == null || !IdPattern.IsMatch(c.id ?? "") || !ids.Add(c.id) || !IsProviderModelValid(c.provider, c.model) || String.IsNullOrWhiteSpace(c.label) || c.label.Length > 60) throw Error("state_error");
        foreach (var id in state.recent) if (!IdPattern.IsMatch(id ?? "")) throw Error("state_error");
        if (String.CompareOrdinal(Today(), state.usage.day) > 0) { state.usage.day = Today(); state.usage.used = 0; }
        return state;
      } catch (SafeError) { throw; } catch { throw Error("state_error"); }
    }
    static void SaveState(State state) {
      string temporary = null;
      try {
        Directory.CreateDirectory(DataDirectory); temporary = StatePath + "." + Guid.NewGuid().ToString("N") + ".tmp";
        byte[] bytes = Encoding.UTF8.GetBytes(Json.Serialize(state));
        using (var stream = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None)) { stream.Write(bytes, 0, bytes.Length); stream.Flush(true); }
        if (File.Exists(StatePath)) File.Replace(temporary, StatePath, null); else File.Move(temporary, StatePath);
      } catch { throw Error("save_error"); } finally { if (temporary != null) { try { File.Delete(temporary); } catch {} } }
    }
    static object Dispatch(Dictionary<string, object> message) {
      State state = LoadState(); string action = (string)message["action"];
      if (action == "status") return Status(state);
      string id = (string)message["id"];
      if (state.recent.Contains(id)) throw Error("replayed");
      if (action == "configure") {
        string connectionId = message.ContainsKey("connectionId") ? (string)message["connectionId"] : null;
        Connection previous = state.connections.Find(c => c.id == connectionId);
        if (connectionId != null && previous == null) throw Error("missing_connection");
        if (previous == null && state.connections.Count >= 8) throw Error("invalid_request");
        Application.EnableVisualStyles();
        using (var form = new ConnectionForm(previous, state.usage.limit)) {
          if (form.ShowDialog() != DialogResult.OK) throw Error("cancelled");
          Connection connection = form.Connection;
          if (previous == null) state.connections.Add(connection); else state.connections[state.connections.IndexOf(previous)] = connection;
          state.usage.limit = form.DailyLimit;
          Remember(state, id); // Durable metadata before saving a new key; an unavailable key fails closed.
          SaveState(state);
          if (form.Secret.Length > 0) Credentials.Write(connection.id, form.Secret);
          return Status(state);
        }
      }
      string wanted = (string)message["connectionId"];
      Connection selected = state.connections.Find(c => c.id == wanted); if (selected == null) throw Error("missing_connection");
      if (action == "remove") {
        Credentials.Delete(selected.id); state.connections.Remove(selected); Remember(state, id); SaveState(state); return Status(state);
      }
      if (!IsProviderModelValid(selected.provider, (string)message["model"])) throw Error("invalid_request");
      if (state.usage.used >= state.usage.limit) throw Error("limit");
      string key = Credentials.Read(selected.id); if (String.IsNullOrWhiteSpace(key)) throw Error("missing_key");
      // Reserve before dispatch and hold the cross-process mutex throughout the call.
      state.usage.used++; Remember(state, id); SaveState(state);
      var request = (Dictionary<string, object>)message["request"];
      try {
        RemoteText result = Send(selected.provider, (string)message["model"], key, request);
        return new { text = result.text, servedModel = result.servedModel, provider = selected.provider, model = (string)message["model"], usage = state.usage };
      } finally { key = null; }
    }
    static void Remember(State state, string id) { state.recent.Add(id); if (state.recent.Count > 1000) state.recent.RemoveAt(0); }
    sealed class RemoteText { public string text; public string servedModel; }
    sealed class ProviderRequest { public string endpoint, header, prefix; public object body; }
    // Pure request formatting. No key is accepted here, and the endpoint cannot
    // be supplied by the extension or a saved connection.
    static ProviderRequest BuildProviderRequest(string provider, string model, Dictionary<string, object> input) {
      if (!IsProviderModelValid(provider, model)) throw Error("invalid_request");
      if (provider == "gemini") return new ProviderRequest {
        endpoint = "https://generativelanguage.googleapis.com/v1beta/models/" + Uri.EscapeDataString(GeminiModelId(model)) + ":generateContent",
        header = "x-goog-api-key", prefix = "",
        body = new {
          systemInstruction = new { parts = new[] { new { text = (string)input["system"] } } },
          contents = new[] { new { role = "user", parts = new[] { new { text = (string)input["input"] } } } },
          generationConfig = new { maxOutputTokens = (int)input["maxOutputTokens"], responseMimeType = "application/json" }
        }
      };
      if (provider == "openai") return new ProviderRequest {
        endpoint = "https://api.openai.com/v1/responses", header = "Authorization", prefix = "Bearer ",
        body = new { model = model, instructions = (string)input["system"], input = (string)input["input"], max_output_tokens = (int)input["maxOutputTokens"], store = false }
      };
      return new ProviderRequest {
        endpoint = "https://api.hicap.ai/v1/chat/completions", header = "api-key", prefix = "",
        body = new { model = model, messages = new[] { new { role = "system", content = (string)input["system"] }, new { role = "user", content = (string)input["input"] } }, max_tokens = (int)input["maxOutputTokens"], stream = false }
      };
    }
    static RemoteText Send(string provider, string model, string key, Dictionary<string, object> input) {
      ProviderRequest plan = BuildProviderRequest(provider, model, input);
      var request = (HttpWebRequest)WebRequest.Create(plan.endpoint);
      request.Method = "POST"; request.ContentType = "application/json"; request.AllowAutoRedirect = false;
      request.Timeout = 90000; request.ReadWriteTimeout = 90000; request.AutomaticDecompression = DecompressionMethods.None;
      request.Headers[plan.header] = plan.prefix + key;
      byte[] bytes = Encoding.UTF8.GetBytes(Json.Serialize(plan.body)); request.ContentLength = bytes.Length;
      using (var deadline = new System.Threading.Timer(delegate { try { request.Abort(); } catch {} }, null, 90000, Timeout.Infinite)) try {
        using (Stream output = request.GetRequestStream()) output.Write(bytes, 0, bytes.Length);
        using (var response = (HttpWebResponse)request.GetResponse()) {
          if ((int)response.StatusCode < 200 || (int)response.StatusCode >= 300) throw Error("provider_unavailable");
          if (response.ContentLength > MaxResponse) throw Error("malformed_response");
          using (Stream stream = response.GetResponseStream()) using (var collected = new MemoryStream()) {
            var chunk = new byte[4096]; int count;
            while ((count = stream.Read(chunk, 0, chunk.Length)) > 0) { if (collected.Length + count > MaxResponse) throw Error("malformed_response"); collected.Write(chunk, 0, count); }
            var parser = new JavaScriptSerializer { MaxJsonLength = MaxResponse, RecursionLimit = 64 };
            var data = parser.DeserializeObject(new UTF8Encoding(false, true).GetString(collected.ToArray())) as Dictionary<string, object>;
            string servedField = provider == "gemini" ? "modelVersion" : "model";
            string served = data != null && data.ContainsKey(servedField) ? data[servedField] as string : null;
            return new RemoteText { text = ExtractText(data, provider), servedModel = IsProviderModelValid(provider, served) ? served : null };
          }
        }
      } catch (WebException error) {
        var response = error.Response as HttpWebResponse;
        if (response != null) { int code = (int)response.StatusCode; response.Close(); if (code == 401 || code == 403) throw Error("provider_auth"); if (code == 429) throw Error("provider_limit"); if (code >= 400 && code < 500) throw Error("provider_request"); }
        if (error.Status == WebExceptionStatus.Timeout || error.Status == WebExceptionStatus.RequestCanceled) throw Error("timeout");
        throw Error("provider_unavailable");
      } catch (SafeError) { throw; } catch { throw Error("malformed_response"); }
    }
    static string ExtractText(Dictionary<string, object> data, string provider) {
      if (data == null) throw Error("malformed_response"); string text = "";
      if (provider == "gemini") {
        var feedback = data.ContainsKey("promptFeedback") ? data["promptFeedback"] as Dictionary<string, object> : null;
        if (data.ContainsKey("promptFeedback") && feedback == null) throw Error("malformed_response");
        if (feedback != null && feedback.ContainsKey("blockReason") && feedback["blockReason"] as string != "BLOCK_REASON_UNSPECIFIED") throw Error("malformed_response");
        var candidates = data.ContainsKey("candidates") ? data["candidates"] as object[] : null;
        var candidate = candidates != null && candidates.Length == 1 ? candidates[0] as Dictionary<string, object> : null;
        var content = candidate != null && candidate.ContainsKey("content") ? candidate["content"] as Dictionary<string, object> : null;
        var parts = content != null && content.ContainsKey("parts") ? content["parts"] as object[] : null;
        if (candidate == null || !candidate.ContainsKey("finishReason") || candidate["finishReason"] as string != "STOP" || content == null
          || !content.ContainsKey("role") || content["role"] as string != "model" || parts == null || parts.Length == 0) throw Error("malformed_response");
        foreach (object entry in parts) {
          var part = entry as Dictionary<string, object>;
          if (part == null || !part.ContainsKey("text") || !(part["text"] is string)) throw Error("malformed_response");
          foreach (string name in part.Keys) if (name != "text" && name != "thought" && name != "thoughtSignature") throw Error("malformed_response");
          if (part.ContainsKey("thought") && (!(part["thought"] is bool) || (bool)part["thought"])) throw Error("malformed_response");
          if (part.ContainsKey("thoughtSignature") && !(part["thoughtSignature"] is string)) throw Error("malformed_response");
          text += (string)part["text"];
          if (text.Length > 32000) throw Error("malformed_response");
        }
      } else if (provider == "hicap") {
        var choices = data.ContainsKey("choices") ? data["choices"] as object[] : null;
        var choice = choices != null && choices.Length == 1 ? choices[0] as Dictionary<string, object> : null;
        var message = choice != null && choice.ContainsKey("message") ? choice["message"] as Dictionary<string, object> : null;
        if (message == null || (message.ContainsKey("refusal") && message["refusal"] != null) || !message.ContainsKey("content") || !(message["content"] is string) || !choice.ContainsKey("finish_reason") || !String.Equals(choice["finish_reason"] as string, "stop", StringComparison.Ordinal)) throw Error("malformed_response");
        text = (string)message["content"];
      } else if (provider == "openai") {
        if (!data.ContainsKey("status") || !String.Equals(data["status"] as string, "completed", StringComparison.Ordinal)) throw Error("malformed_response");
        var output = data.ContainsKey("output") ? data["output"] as object[] : null; if (output == null) throw Error("malformed_response");
        foreach (object item in output) {
          var entry = item as Dictionary<string, object>; if (entry == null || !entry.ContainsKey("type")) continue;
          if (entry["type"] as string != "message") continue;
          var content = entry.ContainsKey("content") ? entry["content"] as object[] : null; if (content == null) continue;
          foreach (object section in content) {
            var part = section as Dictionary<string, object>;
            if (part != null && part.ContainsKey("type") && (part["type"] as string == "refusal" || part["type"] as string == "error")) throw Error("malformed_response");
            if (part != null && part.ContainsKey("type") && part["type"] as string == "output_text" && part.ContainsKey("text") && part["text"] is string) text += (string)part["text"];
          }
        }
      } else throw Error("malformed_response");
      if (String.IsNullOrWhiteSpace(text) || text.Length > 32000) throw Error("malformed_response"); return text;
    }
    static int SelfTest() {
      int count = 0;
      Action<bool> check = value => { count++; if (!value) throw new Exception("Self test failed"); };
      try {
        var valid = Json.DeserializeObject("{\"version\":1,\"id\":\"11111111-1111-1111-1111-111111111111\",\"action\":\"status\"}") as Dictionary<string, object>;
        ValidateMessage(valid); check(true);
        var bytes = new MemoryStream(); WriteFrame(bytes, "{\"test\":\"é\"}"); bytes.Position = 0; check(ReadFrame(bytes) == "{\"test\":\"é\"}"); check(ReadFrame(bytes) == null);
        foreach (string invalid in new[] { "{\"version\":1,\"id\":\"bad\",\"action\":\"status\"}", "{\"version\":1,\"id\":\"11111111-1111-1111-1111-111111111111\",\"action\":\"status\",\"apiKey\":\"dummy-not-a-key\"}", "{\"version\":1,\"id\":\"11111111-1111-1111-1111-111111111111\",\"action\":\"shell\"}" }) {
          bool rejected = false; try { ValidateMessage(Json.DeserializeObject(invalid) as Dictionary<string, object>); } catch (SafeError) { rejected = true; } check(rejected);
        }
        var review = Json.DeserializeObject("{\"version\":1,\"id\":\"11111111-1111-1111-1111-111111111111\",\"action\":\"review\",\"connectionId\":\"22222222-2222-2222-2222-222222222222\",\"stage\":\"interpret\",\"model\":\"model/example-1\",\"request\":{\"system\":\"A rule\",\"input\":\"A prompt\",\"maxOutputTokens\":1600,\"policyVersion\":\"1\"}}") as Dictionary<string, object>;
        ValidateMessage(review); check(true);
        var request = (Dictionary<string, object>)review["request"];
        Action<Action> mustReject = mutation => { mutation(); bool rejected = false; try { ValidateMessage(review); } catch (SafeError) { rejected = true; } check(rejected); };
        mustReject(delegate { request["maxOutputTokens"] = 1601; }); request["maxOutputTokens"] = 1600;
        mustReject(delegate { request["input"] = new string('x', 32001); }); request["input"] = "A prompt";
        mustReject(delegate { review["model"] = "https://evil.example/?key=not-a-key"; }); review["model"] = "model/example-1";
        mustReject(delegate { review["endpoint"] = "https://evil.example"; }); review.Remove("endpoint");
        mustReject(delegate { request["apiKey"] = "dummy-not-a-key"; }); request.Remove("apiKey");
        mustReject(delegate { request["policyVersion"] = "0"; }); request["policyVersion"] = "1";
        foreach (byte[] invalid in new[] { new byte[] { 0, 0, 0, 0 }, new byte[] { 255, 255, 255, 255 }, new byte[] { 2, 0, 0, 0, 65 } }) {
          bool rejected = false; try { ReadFrame(new MemoryStream(invalid)); } catch (SafeError) { rejected = true; } check(rejected);
        }
        check(ExtractText(Json.DeserializeObject("{\"choices\":[{\"finish_reason\":\"stop\",\"message\":{\"content\":\"{\\\"ok\\\":true}\"}}]}") as Dictionary<string, object>, "hicap") == "{\"ok\":true}");
        check(ExtractText(Json.DeserializeObject("{\"status\":\"completed\",\"output\":[{\"type\":\"message\",\"content\":[{\"type\":\"output_text\",\"text\":\"hello\"}]}]}") as Dictionary<string, object>, "openai") == "hello");
        foreach (string malformed in new[] { "{\"choices\":[{\"finish_reason\":\"length\",\"message\":{\"content\":\"truncated\"}}]}", "{\"choices\":[{\"finish_reason\":\"stop\",\"message\":{\"content\":null}}]}", "{\"choices\":[{\"finish_reason\":\"stop\",\"message\":{\"content\":\"partial\",\"refusal\":\"refused\"}}]}" }) {
          bool rejected = false; try { ExtractText(Json.DeserializeObject(malformed) as Dictionary<string, object>, "hicap"); } catch (SafeError) { rejected = true; } check(rejected);
        }
        bool incompleteRejected = false; try { ExtractText(Json.DeserializeObject("{\"status\":\"incomplete\",\"output\":[]}") as Dictionary<string, object>, "openai"); } catch (SafeError) { incompleteRejected = true; } check(incompleteRejected);
        bool refusalRejected = false; try { ExtractText(Json.DeserializeObject("{\"status\":\"completed\",\"output\":[{\"type\":\"message\",\"content\":[{\"type\":\"output_text\",\"text\":\"partial\"},{\"type\":\"refusal\",\"refusal\":\"refused\"}]}]}") as Dictionary<string, object>, "openai"); } catch (SafeError) { refusalRejected = true; } check(refusalRejected);
        // Provider formatting and parser fixtures are pure: no credential store,
        // native state, network request, account model or installation is used.
        check(IsProviderModelValid("openai", "model/example-1"));
        check(IsProviderModelValid("hicap", "model/example-1"));
        check(IsProviderModelValid("gemini", "gemini-fixture"));
        check(IsProviderModelValid("gemini", "models/gemini-fixture"));
        check(!IsProviderModelValid("other", "gemini-fixture"));
        foreach (string invalidModel in new[] { "", "models/", "models/models/test", "../bad", "models/../bad", "gemini/other", "gemini:other", "gemini?key=bad", "gemini#bad", "gemini\n", "gemini\r", "gemini\0", "gemini\u2028", new string('x', 121) }) {
          check(!IsProviderModelValid("gemini", invalidModel));
          bool rejected = false; try { BuildProviderRequest("gemini", invalidModel, request); } catch (SafeError) { rejected = true; } check(rejected);
        }
        var google = BuildProviderRequest("gemini", "models/gemini-fixture", request);
        check(google.endpoint == "https://generativelanguage.googleapis.com/v1beta/models/gemini-fixture:generateContent");
        check(google.header == "x-goog-api-key" && google.prefix == "" && !google.endpoint.Contains("?"));
        var googleBody = Json.DeserializeObject(Json.Serialize(google.body)) as Dictionary<string, object>;
        var systemPart = ((object[])((Dictionary<string, object>)googleBody["systemInstruction"])["parts"])[0] as Dictionary<string, object>;
        var userContent = ((object[])googleBody["contents"])[0] as Dictionary<string, object>;
        var userPart = ((object[])userContent["parts"])[0] as Dictionary<string, object>;
        var config = googleBody["generationConfig"] as Dictionary<string, object>;
        check((string)systemPart["text"] == (string)request["system"]);
        check((string)userContent["role"] == "user" && (string)userPart["text"] == (string)request["input"]);
        check((int)config["maxOutputTokens"] == 1600 && (string)config["responseMimeType"] == "application/json");
        check(googleBody.Count == 3 && config.Count == 2 && !googleBody.ContainsKey("tools"));
        var direct = BuildProviderRequest("openai", "model/example-1", request);
        check(direct.endpoint == "https://api.openai.com/v1/responses" && direct.header == "Authorization" && direct.prefix == "Bearer ");
        var gateway = BuildProviderRequest("hicap", "model/example-1", request);
        check(gateway.endpoint == "https://api.hicap.ai/v1/chat/completions" && gateway.header == "api-key" && gateway.prefix == "");
        bool unknownProvider = false; try { BuildProviderRequest("other", "gemini-fixture", request); } catch (SafeError) { unknownProvider = true; } check(unknownProvider);
        Func<string, object[], Dictionary<string, object>> gemini = (finish, parts) => Json.DeserializeObject(Json.Serialize(new {
          candidates = new[] { new { finishReason = finish, content = new { role = "model", parts = parts } } }
        })) as Dictionary<string, object>;
        var success = gemini("STOP", new object[] { new { text = "{\"ok\":" }, new { text = "true}", thought = false, thoughtSignature = "opaque-fixture-signature" } });
        check(ExtractText(success, "gemini") == "{\"ok\":true}");
        success["promptFeedback"] = new Dictionary<string, object> { { "blockReason", "BLOCK_REASON_UNSPECIFIED" } };
        check(ExtractText(success, "gemini") == "{\"ok\":true}");
        Action<Dictionary<string, object>> rejectGemini = body => { bool rejected = false; try { ExtractText(body, "gemini"); } catch (SafeError) { rejected = true; } check(rejected); };
        rejectGemini(new Dictionary<string, object>());
        rejectGemini(new Dictionary<string, object> { { "candidates", new object[0] } });
        var duplicate = gemini("STOP", new object[] { new { text = "hello" } }); duplicate["candidates"] = new object[] { ((object[])duplicate["candidates"])[0], ((object[])duplicate["candidates"])[0] }; rejectGemini(duplicate);
        foreach (string reason in new[] { "MAX_TOKENS", "SAFETY", "RECITATION", "OTHER", "" }) rejectGemini(gemini(reason, new object[] { new { text = "partial" } }));
        foreach (object part in new object[] { null, new { text = 2 }, new { text = "thought", thought = true }, new { text = "wrong type", thought = 0 }, new { text = "bad signature", thoughtSignature = 2 }, new { text = "tool", functionCall = new { name = "ignored" } }, new { inlineData = new { mimeType = "image/png" } }, new { text = "" }, new { text = new string('x', 32001) } }) rejectGemini(gemini("STOP", new object[] { part }));
        var blocked = gemini("STOP", new object[] { new { text = "partial" } }); blocked["promptFeedback"] = new Dictionary<string, object> { { "blockReason", "SAFETY" } }; rejectGemini(blocked);
        var malformedFeedback = gemini("STOP", new object[] { new { text = "hello" } }); malformedFeedback["promptFeedback"] = null; rejectGemini(malformedFeedback);
        var wrongRole = gemini("STOP", new object[] { new { text = "hello" } }); ((Dictionary<string, object>)((Dictionary<string, object>)((object[])wrongRole["candidates"])[0])["content"])["role"] = "user"; rejectGemini(wrongRole);
        var noReason = gemini("STOP", new object[] { new { text = "hello" } }); ((Dictionary<string, object>)((object[])noReason["candidates"])[0]).Remove("finishReason"); rejectGemini(noReason);
        Console.WriteLine("PASS " + count + " native companion checks; no state, credentials or network used."); return 0;
      } catch { Console.WriteLine("FAIL native companion self-test."); return 1; }
    }
  }

  sealed class ConnectionForm : Form {
    static readonly string[] ProviderIds = new[] { "openai", "gemini", "hicap" };
    readonly TextBox label = new TextBox(), model = new TextBox(), key = new TextBox();
    readonly ComboBox provider = new ComboBox(); readonly NumericUpDown limit = new NumericUpDown();
    readonly Connection previous;
    public Connection Connection { get; private set; }
    public string Secret { get { return key.Text.Trim(); } }
    public int DailyLimit { get { return (int)limit.Value; } }
    public ConnectionForm(Connection existing, int dailyLimit) {
      previous = existing; Text = "Prompt Wizard · Connect your AI service"; Width = 570; Height = 560; StartPosition = FormStartPosition.CenterScreen;
      FormBorderStyle = FormBorderStyle.FixedDialog; MaximizeBox = false; MinimizeBox = false;
      var panel = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(24), ColumnCount = 1, AutoScroll = true };
      panel.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100)); Controls.Add(panel);
      panel.Controls.Add(new Label { Text = "Save your own API connection", AutoSize = true, Font = new Font(SystemFonts.MessageBoxFont.FontFamily, 14, FontStyle.Bold) });
      panel.Controls.Add(new Label { Text = "Your key goes to Windows Credential Manager. The Chrome extension does not receive it. Requests go directly to the service you choose.", AutoSize = true, MaximumSize = new Size(490, 0), Margin = new Padding(0, 8, 0, 12) });
      Add(panel, "Service", provider); provider.DropDownStyle = ComboBoxStyle.DropDownList; provider.Items.AddRange(new object[] { "OpenAI (ChatGPT models)", "Google Gemini", "Hicap (multiple models)" }); provider.SelectedIndex = existing == null ? 0 : Array.IndexOf(ProviderIds, existing.provider);
      if (existing != null) provider.Enabled = false; // Changing provider requires a new connection, never reuses a different service's key.
      Add(panel, "Connection name", label); label.MaxLength = 60; label.Text = existing == null ? "My AI connection" : existing.label;
      Add(panel, "Exact model ID from your service's model list", model); model.MaxLength = 120; model.Text = existing == null ? "" : existing.model;
      Add(panel, existing == null ? "API key" : "Replacement API key (leave blank to keep the saved key)", key); key.UseSystemPasswordChar = true; key.MaxLength = 2048;
      Add(panel, "Maximum attempts per day across all connections (UTC)", limit); limit.Minimum = 0; limit.Maximum = 1000; limit.Value = dailyLimit;
      panel.Controls.Add(new Label { Text = "Default: 20 attempts/day. Failed requests can still cost money. This personal limit is not a dollar budget. Connecting does not make a paid test request.", AutoSize = true, MaximumSize = new Size(490, 0), Margin = new Padding(0, 8, 0, 12) });
      var actions = new FlowLayoutPanel { AutoSize = true, FlowDirection = FlowDirection.RightToLeft, Dock = DockStyle.Fill };
      var save = new Button { Text = "Save connection", AutoSize = true }; var cancel = new Button { Text = "Cancel", AutoSize = true, DialogResult = DialogResult.Cancel };
      actions.Controls.Add(save); actions.Controls.Add(cancel); panel.Controls.Add(actions); AcceptButton = save; CancelButton = cancel;
      save.Click += delegate {
        string selectedProvider = provider.SelectedIndex >= 0 && provider.SelectedIndex < ProviderIds.Length ? ProviderIds[provider.SelectedIndex] : "";
        if (String.IsNullOrWhiteSpace(label.Text) || !Host.IsProviderModelValid(selectedProvider, model.Text) || (existing == null && String.IsNullOrWhiteSpace(key.Text)) || key.Text.IndexOfAny(new[] { '\r', '\n', '\0' }) >= 0) { MessageBox.Show(this, "Choose a service, enter a connection name, an exact model ID and an API key. Gemini accepts a model ID or models/ID. Keys cannot contain line breaks.", "Check the connection", MessageBoxButtons.OK, MessageBoxIcon.Information); return; }
        Connection = new Connection { id = existing == null ? Guid.NewGuid().ToString() : existing.id, provider = selectedProvider, label = label.Text.Trim(), model = model.Text.Trim() };
        DialogResult = DialogResult.OK; Close();
      };
    }
    static void Add(TableLayoutPanel panel, string title, Control input) {
      panel.Controls.Add(new Label { Text = title, AutoSize = true, Margin = new Padding(0, 8, 0, 3) });
      input.AccessibleName = title;
      input.Dock = DockStyle.Top;
      panel.Controls.Add(input);
    }
    protected override void Dispose(bool disposing) { if (disposing) key.Text = ""; base.Dispose(disposing); }
  }
  static class Credentials {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct Credential {
      public UInt32 Flags, Type; public string TargetName, Comment; public System.Runtime.InteropServices.ComTypes.FILETIME LastWritten; public UInt32 CredentialBlobSize; public IntPtr CredentialBlob; public UInt32 Persist, AttributeCount; public IntPtr Attributes; public string TargetAlias, UserName;
    }
    [DllImport("advapi32.dll", EntryPoint = "CredWriteW", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool CredWrite(ref Credential credential, UInt32 flags);
    [DllImport("advapi32.dll", EntryPoint = "CredReadW", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool CredRead(string target, UInt32 type, UInt32 flags, out IntPtr credential);
    [DllImport("advapi32.dll", EntryPoint = "CredDeleteW", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool CredDelete(string target, UInt32 type, UInt32 flags);
    [DllImport("advapi32.dll")] static extern void CredFree(IntPtr credential);
    static string Target(string id) { return "PromptWizard/Api/" + id; }
    public static void Write(string id, string secret) {
      IntPtr pointer = Marshal.StringToCoTaskMemUni(secret);
      try { var credential = new Credential { Type = 1, TargetName = Target(id), UserName = "Prompt Wizard", CredentialBlobSize = (uint)Encoding.Unicode.GetByteCount(secret), CredentialBlob = pointer, Persist = 2 }; if (!CredWrite(ref credential, 0)) throw new SafeError("credential_error", "Windows could not save the API key."); }
      finally { Marshal.ZeroFreeCoTaskMemUnicode(pointer); }
    }
    public static string Read(string id) {
      IntPtr pointer; if (!CredRead(Target(id), 1, 0, out pointer)) return null;
      try { var credential = (Credential)Marshal.PtrToStructure(pointer, typeof(Credential)); if (credential.CredentialBlobSize > 8192) return null; return Marshal.PtrToStringUni(credential.CredentialBlob, (int)credential.CredentialBlobSize / 2); }
      finally { CredFree(pointer); }
    }
    public static void Delete(string id) { if (!CredDelete(Target(id), 1, 0) && Marshal.GetLastWin32Error() != 1168) throw new SafeError("credential_error", "Windows could not remove the saved API key."); }
  }
}
