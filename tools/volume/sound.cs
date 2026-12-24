// Study Buddy Sound: the part of the Study Buddy Helper that moves the sliders of the Windows volume mixer.
// Eric Moore, ELM Creative Productions. All rights reserved.
// It answers only on this computer (127.0.0.1, never the network), only the Study Buddy's own web addresses, and it can do
// three things: tell the sliders, move or mute one, and give the person's radio stations their phrases in Windows Voice Access
// ("Play NAME", "Stop NAME"). Such a phrase reaches the open Study Buddy page, or opens that Study Buddy. The page can send names
// only, never a file, an address or a command. Nothing leaves this computer.
// Built on the person's own computer by the setup (opener.cmd), with the compiler of Windows: C# 5, plain letters only.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using System.Xml;

[assembly: AssemblyTitle("Study Buddy Sound")]
[assembly: AssemblyProduct("Study Buddy Helper")]
[assembly: AssemblyCompany("ELM Creative Productions")]
[assembly: AssemblyVersion("3.0.0.0")]

namespace StudyBuddy {

class Slider { public string Id, Name; public int Volume; public bool Mute, Whole; }

interface ISound { List<Slider> Look(); bool Move(string id, int? volume, bool? mute); bool Here(); }

static class Program {
  [STAThread] static int Main(string[] args) {
    bool test = Environment.GetEnvironmentVariable("SBH_TEST") != null || args.Length > 0 && args[0] == "test";
    if (args.Length == 1 && args[0] == "clear") { Server.Voice(test).Clear(); return 0; }
    if (args.Length == 3 && (args[0] == "play" || args[0] == "stop")) return Said(args[0], args[1], args[2], test);
    bool first;
    using (new Mutex(true, "Local\\StudyBuddySound" + (test ? "Test" : ""), out first)) {   // one for each signed-in person
      if (!first) return 0;
      return new Server(new WindowsSound(), test ? Server.TestPorts : Server.Ports, Server.Voice(test)).Run();
    }
  }

  // A phrase was said. The helper that runs passes it to the open page. No page is open: "play" opens that Study Buddy, "stop" does nothing.
  static int Said(string does, string name, string site, bool test) {
    if (!Phrases.Good(name) || Array.IndexOf(Server.Pages, site) < 0) return 2;
    foreach (int port in test ? Server.TestPorts : Server.Ports) {
      try {
        using (TcpClient c = new TcpClient()) {
          IAsyncResult going = c.BeginConnect(IPAddress.Loopback, port, null, null); if (!going.AsyncWaitHandle.WaitOne(1500)) continue; c.EndConnect(going);
          c.ReceiveTimeout = Server.SaidMs + 4000; NetworkStream s = c.GetStream();
          byte[] b = Encoding.ASCII.GetBytes("POST /v1/said?do=" + does + "&say=" + Uri.EscapeDataString(name) + " HTTP/1.1\r\nHost: 127.0.0.1:" + port + "\r\nOrigin: " + site + "\r\nContent-Length: 0\r\n\r\n"); s.Write(b, 0, b.Length);
          string answer = new StreamReader(s, Encoding.UTF8).ReadToEnd(); if (answer.IndexOf("\"ok\":true", StringComparison.Ordinal) < 0) continue;
          if (answer.IndexOf("\"taken\":true", StringComparison.Ordinal) >= 0) return 0; break;
        }
      } catch (SocketException) { } catch (IOException) { }
    }
    if (does == "stop") return 3;
    string open = site + "/?play=" + Uri.EscapeDataString(name);
    if (test) { File.WriteAllText(Path.Combine(Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location), "page.txt"), open); return 0; }
    Process.Start(new ProcessStartInfo(open) { UseShellExecute = true }); return 0;
  }
}

// ---- the small server --------------------------------------------------------------------------------------------
class Server {
  // More than one: the first can be taken by another program, or by the helper of another person signed in on this computer.
  public static readonly int[] Ports = { 47611, 47612, 47613 }, TestPorts = { 47711, 47712, 47713 };
  public static readonly string[] Pages = { "https://gregs-study-buddy.web.app", "https://jacens-study-buddy.web.app", "https://study-buddy-sync.web.app",
    "https://paulinas-study-buddy.web.app", "https://gregs-study-buddy-test.web.app" };
  public const int SaidMs = 5000; const int LimitMs = 4000, Most = 24, WaitMs = 25000;
  readonly ISound sound; readonly int[] ports; readonly object busy = new object(); readonly Phrases voice; readonly Line line = new Line(); readonly object list = new object(); int open, port;

  public Server(ISound sound, int[] ports, Phrases voice) { this.sound = sound; this.ports = ports; this.voice = voice; }
  public static Phrases Voice(bool test) { string exe = Assembly.GetExecutingAssembly().Location, here = Path.GetDirectoryName(exe); return new Phrases(Path.Combine(here, "Phrases"), exe, test ? Path.Combine(here, "CustomCommands.json") : null); }

  public int Run() {
    TcpListener listener = null;
    foreach (int p in ports) {
      try { listener = new TcpListener(IPAddress.Loopback, p); listener.ExclusiveAddressUse = true; listener.Start(Most); port = p; break; }
      catch (SocketException) { listener = null; }
    }
    if (listener == null) return 1;
    int threads, io; ThreadPool.GetMinThreads(out threads, out io); ThreadPool.SetMinThreads(Math.Max(threads, Most), io);   // pages that wait must not hold up the others
    while (true) {
      TcpClient client;
      try { client = listener.AcceptTcpClient(); } catch (SocketException) { Thread.Sleep(200); continue; }
      if (Interlocked.Increment(ref open) > Most) { Interlocked.Decrement(ref open); client.Close(); continue; }
      ThreadPool.QueueUserWorkItem(delegate { try { Serve(client); } catch (Exception) { } finally { client.Close(); Interlocked.Decrement(ref open); } });
    }
  }

  void Serve(TcpClient client) {
    client.ReceiveTimeout = client.SendTimeout = 3000; client.NoDelay = true;
    NetworkStream stream = client.GetStream();
    string head = Head(stream); if (head == null) return;
    string[] lines = head.Split(new[] { "\r\n" }, StringSplitOptions.None), first = lines[0].Split(' ');
    string origin = "", host = "";
    for (int i = 1; i < lines.Length; i++) {
      int at = lines[i].IndexOf(':'); if (at < 1) continue;
      string name = lines[i].Substring(0, at).Trim().ToLowerInvariant(), value = lines[i].Substring(at + 1).Trim();
      if (name == "origin") origin = value; else if (name == "host") host = value;
    }
    // Any web page can try to call this address, but the browser always tells which page is asking: only the Study Buddies get an answer.
    if (first.Length != 3 || host != "127.0.0.1:" + port || Array.IndexOf(Pages, origin) < 0) { Answer(stream, 403, "", "{\"ok\":false}"); return; }
    if (first[0] == "OPTIONS") { Answer(stream, 204, origin, ""); return; }
    int status; string body;
    try { body = Do(first[0], first[1], origin, client.Client, out status); } catch (Exception) { status = 503; body = "{\"ok\":false,\"error\":\"busy\"}"; }
    Answer(stream, status, origin, body);
  }

  static string Head(Stream stream) {
    byte[] data = new byte[8192]; int n = 0; DateTime until = DateTime.UtcNow.AddSeconds(5);
    while (n < data.Length && DateTime.UtcNow < until) {
      int got = stream.Read(data, n, data.Length - n); if (got <= 0) return null;
      n += got; string text = Encoding.ASCII.GetString(data, 0, n); int end = text.IndexOf("\r\n\r\n", StringComparison.Ordinal);
      if (end >= 0) return text.Substring(0, end);
    }
    return null;
  }

  static void Answer(Stream stream, int status, string origin, string body) {
    byte[] content = Encoding.UTF8.GetBytes(body);
    string head = "HTTP/1.1 " + status + " -\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: " + content.Length + "\r\nCache-Control: no-store\r\nVary: Origin\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n";
    if (origin != "") head += "Access-Control-Allow-Origin: " + origin + "\r\nAccess-Control-Allow-Methods: GET, POST\r\nAccess-Control-Allow-Private-Network: true\r\n";
    byte[] top = Encoding.ASCII.GetBytes(head + "\r\n"); stream.Write(top, 0, top.Length); stream.Write(content, 0, content.Length); stream.Flush();
  }

  string Do(string method, string target, string site, Socket from, out int status) {
    // Another person is using this computer now: their own helper answers, on the next address
    if (!sound.Here()) { status = 409; return "{\"ok\":false,\"error\":\"other\"}"; }
    if (method == "GET" && target == "/v1/look") {
      List<Slider> all = Limited(delegate { return sound.Look(); }); StringBuilder s = new StringBuilder("{\"ok\":true,\"v\":3,\"apps\":[");
      for (int i = 0; i < all.Count; i++) {
        Slider a = all[i];
        s.Append(i > 0 ? "," : "").Append("{\"id\":").Append(Quote(a.Id)).Append(",\"name\":").Append(Quote(a.Name)).Append(",\"volume\":").Append(a.Volume.ToString(CultureInfo.InvariantCulture))
          .Append(",\"mute\":").Append(a.Mute ? "true" : "false").Append(",\"whole\":").Append(a.Whole ? "true" : "false").Append("}");
      }
      status = 200; return s.Append("]}").ToString();
    }
    Match m = Regex.Match(target, "^/v1/move\\?id=([a-z0-9]{1,16})(?:&volume=([0-9]{1,3}))?(?:&mute=([01]))?$");
    if (method == "POST" && m.Success && (m.Groups[2].Success || m.Groups[3].Success)) {
      int? volume = null; bool? mute = null; string id = m.Groups[1].Value;
      if (m.Groups[2].Success) volume = Math.Min(100, int.Parse(m.Groups[2].Value, CultureInfo.InvariantCulture));
      if (m.Groups[3].Success) mute = m.Groups[3].Value == "1";
      bool there = Limited(delegate { return sound.Move(id, volume, mute); });
      status = 200; return "{\"ok\":true,\"there\":" + (there ? "true" : "false") + "}";
    }
    m = Regex.Match(target, "^/v1/phrases\\?set=([^&#]{0,3000})&drop=([^&#]{0,3000})$");
    if (method == "POST" && m.Success) {
      if (!Monitor.TryEnter(list, LimitMs)) throw new TimeoutException();   // two pages at the same moment: one after the other
      try {
        int added, removed; string state = voice.Change(site, Uri.UnescapeDataString(m.Groups[1].Value).Split(','), Uri.UnescapeDataString(m.Groups[2].Value).Split(','), out added, out removed);
        status = 200; return "{\"ok\":true,\"state\":" + Quote(state) + ",\"added\":" + added.ToString(CultureInfo.InvariantCulture) + ",\"removed\":" + removed.ToString(CultureInfo.InvariantCulture) + "}";
      } finally { Monitor.Exit(list); }
    }
    m = Regex.Match(target, "^/v1/wait\\?seen=([0-9]{1,9})$");
    if (method == "GET" && m.Success) {
      string wish = line.Wait(site, int.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture), delegate { try { return !(from.Poll(0, SelectMode.SelectRead) && from.Available == 0); } catch (Exception) { return false; } }, WaitMs);
      status = 200; return "{\"ok\":true" + wish + "}";
    }
    m = Regex.Match(target, "^/v1/said\\?do=(play|stop)&say=([A-Za-z0-9%]{1,120})$");
    if (method == "POST" && m.Success && Phrases.Good(Uri.UnescapeDataString(m.Groups[2].Value))) {
      bool taken = line.Ask(site, m.Groups[1].Value, Uri.UnescapeDataString(m.Groups[2].Value), SaidMs);
      status = 200; return "{\"ok\":true,\"taken\":" + (taken ? "true" : "false") + "}";
    }
    status = 404; return "{\"ok\":false}";
  }

  // One look at Windows at a time, each in a thread of its own with a time limit: a sound driver that hangs can't freeze this.
  T Limited<T>(Func<T> work) {
    if (!Monitor.TryEnter(busy, LimitMs)) throw new TimeoutException();
    Monitor.Exit(busy);
    T value = default(T); Exception bad = null; bool got = false; ManualResetEvent done = new ManualResetEvent(false);
    Thread thread = new Thread(delegate() {
      if (!Monitor.TryEnter(busy, LimitMs)) { done.Set(); return; }
      try { value = work(); got = true; } catch (Exception e) { bad = e; } finally { Monitor.Exit(busy); done.Set(); }
    });
    thread.IsBackground = true; thread.SetApartmentState(ApartmentState.MTA); thread.Start();
    if (!done.WaitOne(LimitMs) || !got) throw new TimeoutException("no answer", bad);
    return value;
  }

  public static string Quote(string text) {
    StringBuilder s = new StringBuilder("\"");
    foreach (char c in text) { if (c == '"' || c == '\\') s.Append('\\').Append(c); else if (c < 32 || c > 126) s.Append("\\u").Append(((int)c).ToString("x4", CultureInfo.InvariantCulture)); else s.Append(c); }
    return s.Append('"').ToString();
  }
}

// ---- phrases for Windows Voice Access: "Play NAME", "Start NAME", "Stop NAME", "Close NAME" for the person's radio stations --------
// The page sends names only. A phrase opens a shortcut that is made here, in the helper's own folder, and that can do one thing: tell this
// program "play" or "stop" with that name. Voice Access has no official way to add a phrase, so this writes into the list it keeps.
// The rules are those of bsm/voice_phrases.py in the laptop app (change both together): a list that looks different is left alone, every
// other phrase stays letter for letter, a copy is kept, and only phrases that open our own shortcuts are ever taken out.
class PhraseError : Exception { public PhraseError(string state) : base(state) { } }

class Phrases {
  static readonly string[] Does = { "Play", "Start", "Stop", "Close" };
  static readonly Regex Name = new Regex("^[A-Za-z0-9]+(?: [A-Za-z0-9]+){0,5}\\z");
  const string Head = "{\"CommandList\":[", Tail = "]}", Fields = "Id,CustomIntent,IsEnabled,CustomEntities,Details", Inside = "Utterance,CustomCommandGroup,ApplicationName,Actions";
  const int Longest = 40, Most = 40, Copies = 5;
  readonly string home, exe, fixedList;
  class Entry { public string Raw, Id, Word, Intent, Opens, Group; }

  public Phrases(string home, string exe, string list) { this.home = home; this.exe = exe; fixedList = list; }
  public static bool Good(string name) { return name.Length <= Longest && Name.IsMatch(name); }
  static string Word(string text) { return Regex.Replace(text.ToLowerInvariant(), "[^a-z0-9]", ""); }

  // "ok", or why nothing was changed: "off" = Voice Access was never used here, "language", "unknown" = its list looks different, "busy"
  public string Change(string site, string[] names, string[] drop, out int added, out int removed) {
    added = removed = 0; List<string> want = new List<string>(), gone = new List<string>();
    foreach (string n in names) if (Good(n) && want.Count < Most && !want.Exists(delegate(string w) { return Word(w) == Word(n); })) want.Add(n);
    foreach (string n in drop) if (Good(n) && gone.Count < Most && !want.Exists(delegate(string w) { return Word(w) == Word(n); })) gone.Add(n);
    for (int turn = 0; ; turn++) {
      string state;
      try { Once(site, want, gone, out added, out removed); return "ok"; }
      catch (PhraseError e) { state = e.Message; if (state != "busy") return state; }
      catch (IOException) { state = "busy"; }   // Voice Access or a virus scanner holds the file for a moment
      catch (UnauthorizedAccessException) { state = "busy"; }
      if (turn == 4) return state; Thread.Sleep(300);
    }
  }

  // Everything this helper ever added is taken out (when the helper is removed)
  public string Clear() {
    for (int turn = 0; ; turn++) {
      try { string file = ListFile(); byte[] was = Read(file); if (was == null) return "ok"; List<Entry> all = Split(was), kept = all.FindAll(delegate(Entry e) { return !Mine(e); }); if (kept.Count != all.Count) Save(file, was, kept, 0); return "ok"; }
      catch (PhraseError e) { if (e.Message != "busy" || turn == 4) return e.Message; }
      catch (IOException) { if (turn == 4) return "busy"; } catch (UnauthorizedAccessException) { if (turn == 4) return "busy"; }
      Thread.Sleep(300);
    }
  }

  void Once(string site, List<string> want, List<string> gone, out int added, out int removed) {
    string file = ListFile(); byte[] was = Read(file); List<Entry> all = was == null ? new List<Entry>() : Split(was);
    HashSet<string> away = new HashSet<string>(), have = new HashSet<string>(), ids = new HashSet<string>();
    foreach (string n in gone) foreach (string d in Does) away.Add(Word(d + n));
    List<Entry> kept = all.FindAll(delegate(Entry e) { return !(Mine(e) && away.Contains(e.Word)); });
    foreach (Entry e in kept) { have.Add(e.Word); have.Add(e.Intent); ids.Add(e.Id); }
    Entry like = kept.Find(delegate(Entry e) { return e.Opens != ""; }); DateTime when = DateTime.Now; List<Entry> fresh = new List<Entry>();
    foreach (string n in want) foreach (string d in Does) {
      string phrase = d + " " + n, link = Path.Combine(home, phrase + ".lnk");
      if (have.Contains(Word(phrase))) { if (File.Exists(link)) Link(link, d, n, site); continue; }
      Link(link, d, n, site); if (!File.Exists(link)) throw new PhraseError("busy");
      while (!ids.Add(when.ToString("yyyyMMddHHmmss", CultureInfo.InvariantCulture))) when = when.AddSeconds(1);
      string id = when.ToString("yyyyMMddHHmmss", CultureInfo.InvariantCulture); have.Add(Word(phrase));
      fresh.Insert(0, new Entry { Raw = "{\"Id\":\"" + id + "\",\"CustomIntent\":\"Task.Customcommand." + Word(phrase) + "\",\"IsEnabled\":true,\"CustomEntities\":[],\"Details\":{\"Utterance\":\"" + phrase
        + "\",\"CustomCommandGroup\":" + Server.Quote(like == null ? "General (default)" : like.Group) + ",\"ApplicationName\":\"All applications\",\"Actions\":[{\"intent\":\"Task.OpenFilePath\",\"entities\":[{\"entity\":" + Server.Quote(link) + ",\"type\":\"Path.File\"}]}]}}" });
    }
    added = fresh.Count; removed = all.Count - kept.Count;
    if (added + removed > 0) { fresh.AddRange(kept); Save(file, was, fresh, added); }
    foreach (string n in gone) foreach (string d in Does) { string link = Path.Combine(home, d + " " + n + ".lnk"); if (!kept.Exists(delegate(Entry e) { return string.Equals(e.Opens, link, StringComparison.OrdinalIgnoreCase); })) try { File.Delete(link); } catch (IOException) { } }
  }

  bool Mine(Entry e) { return e.Opens.StartsWith(home + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase); }

  string ListFile() {
    if (fixedList != null) return fixedList;
    string root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "VoiceAccess"); if (!Directory.Exists(root)) throw new PhraseError("off");
    string language = Convert.ToString(Microsoft.Win32.Registry.GetValue("HKEY_CURRENT_USER\\Software\\Microsoft\\VoiceAccess", "CurrentLanguage", null), CultureInfo.InvariantCulture), lists = Path.Combine(root, "CustomCommands");
    if (language == "") { string[] there = Directory.Exists(lists) ? Directory.GetDirectories(lists, "*-*") : new string[0]; if (there.Length != 1) throw new PhraseError("off"); language = Path.GetFileName(there[0]); }
    if (!Regex.IsMatch(language, "^en-[A-Za-z]{2}\\z")) throw new PhraseError("language");   // the words "Play" and "Stop" are English
    return Path.Combine(Path.Combine(lists, language), "CustomCommands.json");
  }

  static byte[] Read(string file) { try { return File.ReadAllBytes(file); } catch (FileNotFoundException) { return null; } catch (DirectoryNotFoundException) { return null; } }

  // Every phrase as it stands in the file, and what it says
  static List<Entry> Split(byte[] data) {
    try {
      string text = new UTF8Encoding(false, true).GetString(data); if (text.StartsWith("\uFEFF", StringComparison.Ordinal)) text = text.Substring(1);
      if (!text.StartsWith(Head, StringComparison.Ordinal) || !text.EndsWith(Tail, StringComparison.Ordinal)) throw new PhraseError("unknown");
      text = text.Substring(Head.Length, text.Length - Head.Length - Tail.Length); List<Entry> all = new List<Entry>(); JavaScriptSerializer json = new JavaScriptSerializer();
      for (int at = 0; at < text.Length; ) {
        if (all.Count > 0 && text[at++] != ',') throw new PhraseError("unknown");
        int from = at, deep = 0; bool quoted = false; if (text[at] != '{') throw new PhraseError("unknown");
        for (; at < text.Length; at++) { char c = text[at];
          if (quoted) { if (c == '\\') at++; else if (c == '"') quoted = false; continue; }
          if (c == '"') quoted = true; else if (c == '{') deep++; else if (c == '}' && --deep == 0) { at++; break; } }
        if (deep != 0 || quoted) throw new PhraseError("unknown");
        string raw = text.Substring(from, at - from); Dictionary<string, object> e = (Dictionary<string, object>)json.DeserializeObject(raw), d = e.ContainsKey("Details") ? e["Details"] as Dictionary<string, object> : null;
        if (d == null || string.Join(",", new List<string>(e.Keys).ToArray()) != Fields || string.Join(",", new List<string>(d.Keys).ToArray()) != Inside) throw new PhraseError("unknown");
        string intent = (string)e["CustomIntent"];
        all.Add(new Entry { Raw = raw, Id = (string)e["Id"], Word = Word((string)d["Utterance"]), Intent = intent.Substring(intent.LastIndexOf('.') + 1), Group = (string)d["CustomCommandGroup"], Opens = Opens(d["Actions"] as object[]) });
      }
      return all;
    } catch (Exception e) { if (e is PhraseError) throw; if (e is ArgumentException || e is InvalidOperationException || e is InvalidCastException || e is NullReferenceException || e is IndexOutOfRangeException) throw new PhraseError("unknown"); throw; }
  }

  // The file a phrase opens, "" when it does something else
  static string Opens(object[] actions) {
    if (actions == null || actions.Length != 1) return ""; Dictionary<string, object> a = actions[0] as Dictionary<string, object>; object intent, list, what;
    if (a == null || !a.TryGetValue("intent", out intent) || !"Task.OpenFilePath".Equals(intent) || !a.TryGetValue("entities", out list)) return "";
    object[] all = list as object[]; Dictionary<string, object> first = all == null || all.Length != 1 ? null : all[0] as Dictionary<string, object>;
    return first != null && first.TryGetValue("entity", out what) && what is string ? (string)what : "";
  }

  void Save(string file, byte[] was, List<Entry> all, int added) {
    string text = Head + string.Join(",", all.ConvertAll(delegate(Entry e) { return e.Raw; }).ToArray()) + Tail; byte[] data = new UTF8Encoding(true).GetPreamble(), body = Encoding.UTF8.GetBytes(text);
    Array.Resize(ref data, data.Length + body.Length); Array.Copy(body, 0, data, data.Length - body.Length, body.Length);
    List<Entry> back = Split(data); if (back.Count != all.Count) throw new PhraseError("unknown"); for (int i = added; i < all.Count; i++) if (back[i].Raw != all[i].Raw) throw new PhraseError("unknown");
    if (was != null) {
      string copies = Path.Combine(home, "Copies"); Put(Path.Combine(copies, "CustomCommands-" + DateTime.Now.ToString("yyyyMMdd-HHmmss-fff", CultureInfo.InvariantCulture) + ".json"), was);
      string[] old = Directory.GetFiles(copies, "CustomCommands-*.json"); Array.Sort(old, StringComparer.Ordinal); for (int i = 0; i < old.Length - Copies; i++) File.Delete(old[i]);
    }
    byte[] now = Read(file); if ((now == null) != (was == null) || now != null && Convert.ToBase64String(now) != Convert.ToBase64String(was)) throw new PhraseError("busy");   // Voice Access saved something this very moment
    Put(file, data);
  }

  // All of it or nothing: a power cut never leaves half a file
  static void Put(string file, byte[] data) {
    Directory.CreateDirectory(Path.GetDirectoryName(file)); string fresh = file + ".new";
    try {
      using (FileStream f = new FileStream(fresh, FileMode.Create, FileAccess.Write)) { f.Write(data, 0, data.Length); f.Flush(true); }
      if (File.Exists(file)) File.Replace(fresh, file, null); else File.Move(fresh, file);
    } finally { if (File.Exists(fresh)) File.Delete(fresh); }
  }

  // A shortcut to this program. Everything in it comes from here: the word, a checked name, and one of the fixed web addresses.
  void Link(string file, string does, string name, string site) {
    Directory.CreateDirectory(home); IShortcut link = (IShortcut)new Shortcut();
    try { link.SetPath(exe); link.SetArguments((does == "Play" || does == "Start" ? "play" : "stop") + " \"" + name + "\" " + site); link.SetWorkingDirectory(Path.GetDirectoryName(exe)); link.SetDescription("Study Buddy: " + does + " " + name); ((IPersistFile)link).Save(file, true); }
    finally { Marshal.ReleaseComObject(link); }
  }
}
[ComImport, Guid("00021401-0000-0000-C000-000000000046")] class Shortcut { }
[ComImport, Guid("000214F9-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IShortcut {
  void Skip3(); void Skip4(); void Skip5(); void Skip6(); void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string text); void Skip8(); void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string folder);
  void Skip10(); void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string text); void Skip12(); void Skip13(); void Skip14(); void Skip15(); void Skip16(); void Skip17(); void Skip18(); void Skip19(); void SetPath([MarshalAs(UnmanagedType.LPWStr)] string file);
}

// ---- the way back: a phrase was said, and the open page of that Study Buddy hears it ---------------------------------------
class Line {
  class Wish { public int Id; public string Site, Text; public bool Taken; }
  class Waiter { public string Site; }
  const int MostWaiting = 4; readonly object change = new object(); readonly List<Waiter> waiting = new List<Waiter>(); Wish open; int last = (int)(DateTime.UtcNow.Ticks / 10000000 % 1000000000);

  // For the page: the next wish, or "" after a while. A page that was closed must not take it.
  public string Wait(string site, int seen, Func<bool> there, int ms) {
    Waiter me = new Waiter { Site = site }; DateTime until = DateTime.UtcNow.AddMilliseconds(ms);
    lock (change) {
      waiting.Add(me); if (waiting.Count > MostWaiting) { waiting.RemoveAt(0); Monitor.PulseAll(change); }
      try {
        while (waiting.Contains(me)) {
          if (open != null && !open.Taken && open.Site == site && open.Id != seen) { if (!there()) return ""; open.Taken = true; Monitor.PulseAll(change); return open.Text; }
          int left = (int)(until - DateTime.UtcNow).TotalMilliseconds; if (left <= 0 || !there()) return ""; Monitor.Wait(change, Math.Min(left, 5000));
        }
        return "";
      } finally { waiting.Remove(me); }
    }
  }
  // For a phrase: did an open page take it?
  public bool Ask(string site, string does, string name, int ms) {
    DateTime until = DateTime.UtcNow.AddMilliseconds(ms);
    lock (change) {
      Wish mine = new Wish { Id = ++last, Site = site }; mine.Text = ",\"id\":" + mine.Id.ToString(CultureInfo.InvariantCulture) + ",\"do\":\"" + does + "\",\"say\":" + Server.Quote(name); open = mine; Monitor.PulseAll(change);
      while (!mine.Taken && open == mine) { int left = (int)(until - DateTime.UtcNow).TotalMilliseconds; if (left <= 0) break; Monitor.Wait(change, left); }
      bool newer = open != mine; if (!newer) open = null; return mine.Taken || newer;   // too late now: a page that comes later must not start it twice
    }
  }
}

// ---- Windows (Core Audio): the same sliders as Settings, System, Sound, Volume mixer ----------------------------------
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class DeviceEnumerator { }

[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IDevices {
  void EnumAudioEndpoints(int flow, int state, out IDeviceList list);
  [PreserveSig] int GetDefaultAudioEndpoint(int flow, int role, out IDevice device);
}
[ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IDeviceList {
  void GetCount(out int count); void Item(int n, out IDevice device);
}
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IDevice {
  void Activate(ref Guid iid, int context, IntPtr options, [MarshalAs(UnmanagedType.IUnknown)] out object made);
}
[ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface ISessions {
  void Skip3(); void Skip4(); void GetSessionEnumerator(out ISessionList list);
}
[ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface ISessionList {
  void GetCount(out int count); void GetSession(int n, [MarshalAs(UnmanagedType.IUnknown)] out object session);
}
[ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface ISession {
  void GetState(out int state); [PreserveSig] int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string name);
  void Skip5(); void Skip6(); void Skip7(); void GetGroupingParam(out Guid group);
  void Skip9(); void Skip10(); void Skip11(); void Skip12(); void Skip13();
  [PreserveSig] int GetProcessId(out int pid); [PreserveSig] int IsSystemSoundsSession();
}
[ComImport, Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IVolume {
  void SetMasterVolume(float level, IntPtr context); void GetMasterVolume(out float level); void SetMute(int mute, IntPtr context); void GetMute(out int mute);
}
[ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IWhole {
  void Skip3(); void Skip4(); void Skip5(); void Skip6(); void SetLevel(float level, IntPtr context); void Skip8(); void GetLevel(out float level);
  void Skip10(); void Skip11(); void Skip12(); void Skip13(); void SetMute(int mute, IntPtr context); void GetMute(out int mute);
}

class Session { public string Id, Path, Given; public int Pid, Volume; public bool System, Playing, Mute; }

class WindowsSound : ISound {
  const int Render = 0, Multimedia = 1, Connected = 1, AnyContext = 23, Playing = 1, Expired = 2;
  readonly Dictionary<string, string> names = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

  public List<Slider> Look() {
    List<object> used = new List<object>();
    try {
      IDevices devices = Devices(used); List<Slider> all = new List<Slider>(); IWhole whole = Whole(devices, used);
      if (whole != null) { float level; int mute; whole.GetLevel(out level); whole.GetMute(out mute); all.Add(new Slider { Id = "master", Name = "Whole computer", Volume = Percent(level), Mute = mute != 0, Whole = true }); }
      all.AddRange(Sliders(Sessions(devices, used, null, null, null)));
      return all;
    } finally { Free(used); }
  }

  public bool Move(string id, int? volume, bool? mute) {
    List<object> used = new List<object>();
    try {
      IDevices devices = Devices(used);
      if (id != "master") return Sessions(devices, used, id, volume, mute).Exists(delegate(Session s) { return s.Id == id; });
      IWhole whole = Whole(devices, used); if (whole == null) return false;
      if (volume.HasValue) whole.SetLevel(volume.Value / 100f, IntPtr.Zero);
      if (mute.HasValue) whole.SetMute(mute.Value ? 1 : 0, IntPtr.Zero);
      return true;
    } finally { Free(used); }
  }

  // Is the person of this helper the one using the computer now (not switched away)?
  public bool Here() {
    IntPtr data; int size;
    if (!WTSQuerySessionInformation(IntPtr.Zero, -1, 8, out data, out size)) return true;
    try { return Marshal.ReadInt32(data) == 0; } finally { WTSFreeMemory(data); }
  }

  static int Percent(float level) { return (int)Math.Round(level * 100); }
  static T Keep<T>(List<object> used, T made) { used.Add(made); return made; }
  static void Free(List<object> used) { for (int i = used.Count - 1; i >= 0; i--) if (used[i] != null && Marshal.IsComObject(used[i])) Marshal.ReleaseComObject(used[i]); }
  static IDevices Devices(List<object> used) { return (IDevices)Keep(used, (object)new DeviceEnumerator()); }
  static T Open<T>(IDevice device, List<object> used) { Guid iid = typeof(T).GUID; object made; device.Activate(ref iid, AnyContext, IntPtr.Zero, out made); return (T)Keep(used, made); }

  static IWhole Whole(IDevices devices, List<object> used) {
    IDevice device; if (devices.GetDefaultAudioEndpoint(Render, Multimedia, out device) < 0 || device == null) return null;   // no speaker or headphones
    Keep(used, (object)device); try { return Open<IWhole>(device, used); } catch (COMException) { return null; }
  }

  // Every program's sound on every speaker. With an id, that program is changed on the way.
  static List<Session> Sessions(IDevices devices, List<object> used, string id, int? volume, bool? mute) {
    List<Session> found = new List<Session>(); IDeviceList speakers; int many, count;
    devices.EnumAudioEndpoints(Render, Connected, out speakers); Keep(used, (object)speakers); speakers.GetCount(out many);
    for (int d = 0; d < many; d++) {
      ISessionList list;
      try {
        IDevice device; speakers.Item(d, out device); Keep(used, (object)device);
        Open<ISessions>(device, used).GetSessionEnumerator(out list); Keep(used, (object)list); list.GetCount(out count);
      } catch (Exception e) { if (!Gone(e)) throw; continue; }   // a speaker unplugged this very moment
      for (int n = 0; n < count; n++) {
        try { object one; list.GetSession(n, out one); Session s = Read(Keep(used, one), id, volume, mute); if (s != null) found.Add(s); }
        catch (Exception e) { if (!Gone(e)) throw; }   // a program that just closed
      }
    }
    return found;
  }
  static bool Gone(Exception e) { return e is ExternalException || e is InvalidCastException || e is ArgumentException || e is IOException; }

  static Session Read(object one, string id, int? volume, bool? mute) {
    ISession control = (ISession)one; int state, pid, quiet; float level; Guid group; string given;
    bool system = control.IsSystemSoundsSession() == 0; control.GetState(out state); if (control.GetProcessId(out pid) < 0) pid = 0;
    string path = system ? "" : PathOf(pid); if (state == Expired || !(system || path != "")) return null;
    control.GetGroupingParam(out group); IVolume sound = (IVolume)one;
    string sid = Hash(system ? "system" : path.ToLowerInvariant() + "|" + group.ToString("N"));
    if (sid == id) { if (volume.HasValue) sound.SetMasterVolume(volume.Value / 100f, IntPtr.Zero); if (mute.HasValue) sound.SetMute(mute.Value ? 1 : 0, IntPtr.Zero); }
    sound.GetMasterVolume(out level); sound.GetMute(out quiet); if (control.GetDisplayName(out given) < 0) given = "";
    return new Session { Id = sid, Path = path, Pid = pid, System = system, Playing = state == Playing, Volume = Percent(level), Mute = quiet != 0, Given = system ? "" : Indirect(given) };
  }

  static string Hash(string text) {
    using (SHA256 sha = SHA256.Create()) { StringBuilder s = new StringBuilder(); byte[] b = sha.ComputeHash(Encoding.UTF8.GetBytes(text)); for (int i = 0; i < 8; i++) s.Append(b[i].ToString("x2", CultureInfo.InvariantCulture)); return s.ToString(); }
  }

  // One slider for each program, as Windows shows them: System sounds first, then by name.
  List<Slider> Sliders(List<Session> sessions) {
    List<string> order = new List<string>(); Dictionary<string, List<Session>> groups = new Dictionary<string, List<Session>>(); Dictionary<int, string> titles = null;
    foreach (Session s in sessions) { if (!groups.ContainsKey(s.Id)) { groups[s.Id] = new List<Session>(); order.Add(s.Id); } groups[s.Id].Add(s); }
    List<Slider> all = new List<Slider>(); Slider bell = null;
    foreach (string id in order) {
      List<Session> group = groups[id]; Session first = group.Find(delegate(Session s) { return s.Playing; }) ?? group[0]; string name = "System sounds";
      if (!first.System) {
        string program = NameOf(first.Path, first.Pid); Session named = group.Find(delegate(Session s) { return s.Given != ""; }); name = named != null ? named.Given : program;
        int twins = order.FindAll(delegate(string o) { return string.Equals(groups[o][0].Path, first.Path, StringComparison.OrdinalIgnoreCase); }).Count;
        if (twins > 1) {   // two sliders of one program: the window tells them apart
          if (titles == null) titles = Titles(); string title = "";
          foreach (Session s in group) if (title == "" && titles.ContainsKey(s.Pid)) title = titles[s.Pid];
          StringBuilder plain = new StringBuilder(); foreach (char c in title) { UnicodeCategory k = char.GetUnicodeCategory(c); if (k != UnicodeCategory.Format && k != UnicodeCategory.Control) plain.Append(c); }
          title = plain.ToString(); if (title.EndsWith(" - " + program, StringComparison.Ordinal)) title = title.Substring(0, title.Length - program.Length - 3);
          if (title.Trim() != "") name = title.Trim();
        }
      }
      Slider made = new Slider { Id = id, Name = name, Volume = first.Volume, Mute = first.Mute }; if (first.System) bell = made; else all.Add(made);
    }
    all.Sort(delegate(Slider a, Slider b) { int c = string.Compare(a.Name, b.Name, StringComparison.OrdinalIgnoreCase); return c != 0 ? c : string.CompareOrdinal(a.Id, b.Id); });
    if (bell != null) all.Insert(0, bell);
    return all;
  }

  // The program's name as Windows shows it
  string NameOf(string path, int pid) {
    if (Path.GetFileName(path).ToLowerInvariant() == "msedgewebview2.exe") {   // a part of another program, such as Teams
      Dictionary<int, int> parents = Parents();
      for (int i = 0; i < 4 && parents.ContainsKey(pid); i++) { pid = parents[pid]; string host = PathOf(pid); if (host == "") break; if (Path.GetFileName(host).ToLowerInvariant() != "msedgewebview2.exe") { path = host; break; } }
    }
    string name; if (names.TryGetValue(path, out name)) return name;
    string stem = Path.GetFileNameWithoutExtension(path); name = "";
    try { FileVersionInfo info = FileVersionInfo.GetVersionInfo(path); name = (info.FileDescription ?? "").Trim(); if (name == "") name = (info.ProductName ?? "").Trim(); } catch (IOException) { }
    if (name == "" || string.Equals(name, stem, StringComparison.OrdinalIgnoreCase)) { string store = StoreName(path); if (store != "") name = store; }
    if (name == "") name = stem;
    if (names.Count > 256) names.Clear();
    names[path] = name; return name;
  }

  // The name of a program from the Microsoft Store, from its own list; "" for any other program
  static string StoreName(string path) {
    for (DirectoryInfo folder = new FileInfo(path).Directory; folder != null && folder.Parent != null; folder = folder.Parent) {
      if (!string.Equals(folder.Parent.Name, "WindowsApps", StringComparison.OrdinalIgnoreCase)) continue;
      try {
        XmlReaderSettings rules = new XmlReaderSettings { DtdProcessing = DtdProcessing.Prohibit, XmlResolver = null }; XmlDocument doc = new XmlDocument { XmlResolver = null };
        using (XmlReader reader = XmlReader.Create(Path.Combine(folder.FullName, "AppxManifest.xml"), rules)) doc.Load(reader);
        XmlElement mine = null;
        foreach (XmlElement app in doc.SelectNodes("//*[local-name()='Application']")) if (mine == null || string.Equals(Path.GetFileName(app.GetAttribute("Executable")), Path.GetFileName(path), StringComparison.OrdinalIgnoreCase)) mine = app;
        XmlElement shown = mine == null ? null : (XmlElement)mine.SelectSingleNode(".//*[local-name()='VisualElements']"); string name = shown == null ? "" : shown.GetAttribute("DisplayName").Trim();
        if (!name.StartsWith("ms-resource:", StringComparison.Ordinal)) return name;
        string key = name.Substring(12).Trim('/'), package = folder.Name.Split('_')[0];   // the name is kept in the program's own list of texts
        return Indirect("@{" + folder.Name + "?ms-resource://" + package + "/" + (key.IndexOf('/') >= 0 ? key : "Resources/" + key) + "}");
      } catch (Exception e) { if (e is IOException || e is UnauthorizedAccessException || e is XmlException) return ""; throw; }
    }
    return "";
  }

  // A name can be a pointer to a text of Windows ("@%SystemRoot%\...,-202")
  static string Indirect(string text) {
    text = (text ?? "").Trim(); if (!text.StartsWith("@", StringComparison.Ordinal)) return text;
    StringBuilder s = new StringBuilder(512); return SHLoadIndirectString(text, s, s.Capacity, IntPtr.Zero) == 0 ? s.ToString().Trim() : "";
  }

  // The full path of a running program, "" when it closed
  static string PathOf(int pid) {
    if (pid == 0) return ""; IntPtr handle = OpenProcess(0x1000, false, pid); if (handle == IntPtr.Zero) return "";
    try { StringBuilder s = new StringBuilder(32768); int size = s.Capacity; return QueryFullProcessImageName(handle, 0, s, ref size) ? s.ToString() : ""; } finally { CloseHandle(handle); }
  }

  static Dictionary<int, int> Parents() {
    Dictionary<int, int> all = new Dictionary<int, int>(); IntPtr snap = CreateToolhelp32Snapshot(2, 0); if (snap == new IntPtr(-1)) return all;
    try { ProcessEntry e = new ProcessEntry(); e.Size = Marshal.SizeOf(typeof(ProcessEntry)); for (bool ok = Process32First(snap, ref e); ok; ok = Process32Next(snap, ref e)) all[e.Pid] = e.Parent; } finally { CloseHandle(snap); }
    return all;
  }

  static Dictionary<int, string> Titles() {
    Dictionary<int, string> all = new Dictionary<int, string>();
    EnumWindows(delegate(IntPtr window, IntPtr none) {
      StringBuilder s = new StringBuilder(512); int pid;
      if (IsWindowVisible(window) && InternalGetWindowText(window, s, s.Capacity) > 0) { GetWindowThreadProcessId(window, out pid); if (!all.ContainsKey(pid)) all[pid] = s.ToString().Trim(); }   // never waits for a window that hangs
      return true;
    }, IntPtr.Zero);
    return all;
  }

  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct ProcessEntry {
    public int Size, Usage, Pid; public IntPtr Heap; public int Module, Threads, Parent, Priority, Flags; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string File;
  }
  delegate bool OneWindow(IntPtr window, IntPtr none);
  [DllImport("wtsapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool WTSQuerySessionInformation(IntPtr server, int session, int what, out IntPtr data, out int size);
  [DllImport("wtsapi32.dll")] static extern void WTSFreeMemory(IntPtr data);
  [DllImport("shlwapi.dll", CharSet = CharSet.Unicode)] static extern int SHLoadIndirectString(string text, StringBuilder found, int size, IntPtr none);
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(int access, bool inherit, int pid);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr process, int flags, StringBuilder path, ref int size);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
  [DllImport("kernel32.dll")] static extern IntPtr CreateToolhelp32Snapshot(int what, int pid);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, EntryPoint = "Process32FirstW")] static extern bool Process32First(IntPtr snap, ref ProcessEntry entry);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, EntryPoint = "Process32NextW")] static extern bool Process32Next(IntPtr snap, ref ProcessEntry entry);
  [DllImport("user32.dll")] static extern bool EnumWindows(OneWindow each, IntPtr none);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int InternalGetWindowText(IntPtr window, StringBuilder text, int size);
  [DllImport("user32.dll")] static extern int GetWindowThreadProcessId(IntPtr window, out int pid);
}
}
