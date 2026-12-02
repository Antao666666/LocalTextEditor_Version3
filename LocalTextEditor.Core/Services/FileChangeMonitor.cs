namespace LocalTextEditor.Services;

public class FileChangeMonitor : IDisposable
{
    private FileSystemWatcher? _watcher;

    public event Action? FileChanged;

    public void Start(string filePath)
    {
        Stop();

        string? directory = Path.GetDirectoryName(filePath);
        string fileName = Path.GetFileName(filePath);

        if (string.IsNullOrWhiteSpace(directory) ||
            !Directory.Exists(directory))
        {
            return;
        }

        _watcher = new FileSystemWatcher(directory, fileName)
        {
            NotifyFilter =
                NotifyFilters.LastWrite |
                NotifyFilters.Size |
                NotifyFilters.FileName
        };

        _watcher.Changed += OnChanged;
        _watcher.Created += OnChanged;
        _watcher.Deleted += OnChanged;
        _watcher.Renamed += OnRenamed;
        _watcher.Error += OnError;

        _watcher.EnableRaisingEvents = true;
    }

    private void OnChanged(object sender, FileSystemEventArgs e)
    {
        FileChanged?.Invoke();
    }

    private void OnRenamed(object sender, RenamedEventArgs e)
    {
        FileChanged?.Invoke();
    }

    private void OnError(object sender, ErrorEventArgs e)
    {
        FileChanged?.Invoke();
    }

    public void Stop()
    {
        if (_watcher == null)
            return;

        _watcher.EnableRaisingEvents = false;
        _watcher.Dispose();
        _watcher = null;
    }

    public void Dispose()
    {
        Stop();
    }
}