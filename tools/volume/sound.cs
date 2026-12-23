// Study Buddy Sound: the part of the Study Buddy Helper that moves the sliders of the Windows volume mixer.
// Eric Moore, ELM Creative Productions. All rights reserved.
// It answers only on this computer (127.0.0.1, never the network), only the Study Buddy's own web addresses, and it can
// do two things: tell the sliders, and move or mute one. It opens, reads and sends nothing else, and keeps nothing.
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
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Xml;

[assembly: AssemblyTitle("Study Buddy Sound")]
[assembly: AssemblyProduct("Study Buddy Helper")]
[assembly: AssemblyCompany("ELM Creative Productions")]
[assembly: AssemblyVersion("2.0.0.0")]

namespace StudyBuddy {

class Slider { public string Id, Name; public int Volume; public bool Mute, Whole; }

interface ISound { List<Slider> Look(); bool Move(string id, int? volume, bool? mute); bool Here(); }

static class Program {
  [STAThread] static int Main(string[] args) {
    bool test = args.Length > 0 && args[0] == "test";
    bool first;
    using (new Mutex(true, "Local\\StudyBuddySound" + (test ? "Test" : ""), out first)) {   // one for each signed-in person
      if (!first) return 0;
      return new Server(new WindowsSound(), test ? Server.TestPorts : Server.Ports).Run();
    }
  }
}

// ---- the small server --------------------------------------------------------------------------------------------
class Server {
  // More than one: the first can be taken by another program, or by the helper of another person signed in on this computer.
  public static readonly int[] Ports = { 47611, 47612, 47613 }, TestPorts = { 47711, 47712, 47713 };
  static readonly string[] Pages = { "https://gregs-study-buddy.web.app", "https://jacens-study-buddy.web.app", "https://study-buddy-sync.web.app",
    "https://paulinas-study-buddy.web.app", "https://gregs-study-buddy-test.web.app" };
  const int LimitMs = 4000, Most = 16;
  readonly ISound sound; readonly int[] ports; readonly object busy = new object(); int open, port;

  public Server(ISound sound, int[] ports) { this.sound = sound; this.ports = ports; }

  public int Run() {
    TcpListener listener = null;
    foreach (int p in ports) {
      try { listener = new TcpListener(IPAddress.Loopback, p); listener.ExclusiveAddressUse = true; listener.Start(Most); port = p; break; }
      catch (SocketException) { listener = null; }
    }
    if (listener == null) return 1;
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
    try { body = Do(first[0], first[1], out status); } catch (Exception) { status = 503; body = "{\"ok\":false,\"error\":\"busy\"}"; }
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

  string Do(string method, string target, out int status) {
    // Another person is using this computer now: their own helper answers, on the next address
    if (!sound.Here()) { status = 409; return "{\"ok\":false,\"error\":\"other\"}"; }
    if (method == "GET" && target == "/v1/look") {
      List<Slider> all = Limited(delegate { return sound.Look(); }); StringBuilder s = new StringBuilder("{\"ok\":true,\"v\":2,\"apps\":[");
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

  static string Quote(string text) {
    StringBuilder s = new StringBuilder("\"");
    foreach (char c in text) { if (c == '"' || c == '\\') s.Append('\\').Append(c); else if (c < 32 || c > 126) s.Append("\\u").Append(((int)c).ToString("x4", CultureInfo.InvariantCulture)); else s.Append(c); }
    return s.Append('"').ToString();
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
