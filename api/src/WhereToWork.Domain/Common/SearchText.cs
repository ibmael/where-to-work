using System.Globalization;
using System.Text;

namespace WhereToWork.Domain.Common;

/// <summary>An entity with a stored, normalised copy of the text people search for.</summary>
public interface ISearchable
{
    string SearchText { get; set; }
    string BuildSearchText();
}

public static class SearchText
{
    /// <summary>
    /// Makes spellings that people treat as equal identical: letter case, accents, Arabic vowel marks,
    /// the forms of alef (أ إ آ ا), ة and ه, ى and ي, and stretched letters (ـ).
    /// </summary>
    public static string Normalize(params ReadOnlySpan<string?> parts)
    {
        var result = new StringBuilder();
        foreach (var part in parts)
        {
            if (string.IsNullOrWhiteSpace(part)) continue;
            if (result.Length > 0) result.Append(' ');
            // FormD splits a letter from its marks, so أ becomes ا and é becomes e once marks are dropped.
            foreach (var c in part.Trim().Normalize(NormalizationForm.FormD))
            {
                if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark || c == 'ـ') continue;
                result.Append(c switch
                {
                    'ة' => 'ه',
                    'ى' => 'ي',
                    'ٱ' => 'ا',
                    _ => char.ToLowerInvariant(c)
                });
            }
        }
        return result.ToString();
    }
}
