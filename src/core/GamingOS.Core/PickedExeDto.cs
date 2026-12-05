namespace GamingOS.Core;

/// <summary>
/// A program the user chose in "Add game". Mirrors PickedExeDto in src/ui/src/contracts/api.ts; change both together.
/// The path stays in the host: the UI only gets what it needs to show.
/// </summary>
/// <param name="FileName">The file name, e.g. "game.exe".</param>
/// <param name="SuggestedTitle">The product name the program carries, else its file name without extension.</param>
/// <param name="Folder">The folder the program is in; only shown to the user so they can tell similar files apart.</param>
public sealed record PickedExeDto(string FileName, string SuggestedTitle, string Folder);
