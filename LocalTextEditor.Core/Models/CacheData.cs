namespace LocalTextEditor.Models;

public class CacheData
{
    public string DocumentPath { get; set; } = string.Empty;

    public string Text { get; set; } = string.Empty;

    public DateTime SavedAtUtc { get; set; }

    public string BaseFileHash { get; set; } = string.Empty;
}