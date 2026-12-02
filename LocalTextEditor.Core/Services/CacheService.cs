using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using LocalTextEditor.Models;

namespace LocalTextEditor.Services;

public class CacheService
{
    private readonly string _cacheDirectory;
    private readonly string _cachePath;
    private readonly SemaphoreSlim _semaphore = new(1, 1);

    public CacheService()
    {
        _cacheDirectory = Path.Combine(
            Environment.GetFolderPath(
                Environment.SpecialFolder.LocalApplicationData),
            "LocalTextEditor",
            "Cache");

        _cachePath = Path.Combine(
            _cacheDirectory,
            "current-document.json");
    }

    public async Task SaveAsync(CacheData data)
    {
        await _semaphore.WaitAsync();

        try
        {
            Directory.CreateDirectory(_cacheDirectory);

            data.SavedAtUtc = DateTime.UtcNow;

            string json = JsonSerializer.Serialize(
                data,
                new JsonSerializerOptions
                {
                    WriteIndented = true
                });

            string temporaryPath = _cachePath + ".tmp";

            await File.WriteAllTextAsync(
                temporaryPath,
                json,
                Encoding.UTF8);

            File.Move(temporaryPath, _cachePath, true);
        }
        finally
        {
            _semaphore.Release();
        }
    }

    public async Task<CacheData?> LoadAsync()
    {
        await _semaphore.WaitAsync();

        try
        {
            if (!File.Exists(_cachePath))
                return null;

            string json = await File.ReadAllTextAsync(_cachePath);

            return JsonSerializer.Deserialize<CacheData>(json);
        }
        finally
        {
            _semaphore.Release();
        }
    }

    public static string CalculateHash(string text)
    {
        byte[] bytes = Encoding.UTF8.GetBytes(text);
        byte[] hash = SHA256.HashData(bytes);

        return Convert.ToHexString(hash);
    }

    public static async Task<string> CalculateFileHashAsync(string path)
    {
        if (!File.Exists(path))
            return string.Empty;

        string text = await File.ReadAllTextAsync(path, Encoding.UTF8);

        return CalculateHash(text);
    }
}