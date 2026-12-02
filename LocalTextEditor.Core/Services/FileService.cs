using System.Text;

namespace LocalTextEditor.Services;

public sealed class FileService
{
    public async Task<string> ReadAsync(string path)
    {
        if (!File.Exists(path))
        {
            throw new FileNotFoundException(
                "Выбранный файл не найден.",
                path);
        }

        return await File.ReadAllTextAsync(
            path,
            Encoding.UTF8);
    }

    public async Task WriteAsync(string path, string text)
    {
        string? directory = Path.GetDirectoryName(path);

        if (string.IsNullOrWhiteSpace(directory))
        {
            throw new IOException(
                "Не удалось определить папку файла.");
        }

        if (!Directory.Exists(directory))
        {
            throw new DirectoryNotFoundException(
                "Папка для сохранения не существует.");
        }

        await File.WriteAllTextAsync(
            path,
            text,
            new UTF8Encoding(false));
    }

    public bool Exists(string path)
    {
        return File.Exists(path);
    }

    public string GetFileName(string path)
    {
        return Path.GetFileName(path);
    }
}