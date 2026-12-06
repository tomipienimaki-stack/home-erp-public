import { useState } from 'react';
import { ClipboardPaste, FileText } from 'lucide-react';
import { useIngredients } from '../hooks/useIngredients';
import { parseRecipeText } from '../lib/recipe-parse';
import { type RecipeFormValues } from './RecipeForm';

interface Props {
  onExtracted: (values: RecipeFormValues, text: string) => void;
  initialText?: string;
}

export function RecipeImportFromText({ onExtracted, initialText = '' }: Props) {
  const { data: known } = useIngredients();
  const [text, setText] = useState(initialText);
  const [error, setError] = useState<string | null>(null);
  const canPaste = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText;

  async function pasteFromClipboard() {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        setText(clip);
        setError(null);
      }
    } catch {
      setError('Leikepöytää ei voitu lukea. Liitä teksti kenttään pitkällä painalluksella.');
    }
  }

  function handleParse() {
    const parsed = parseRecipeText(text, known ?? []);
    if (!parsed) {
      setError('Tekstistä ei löytynyt reseptiä. Tarkista, että ensimmäisellä rivillä on reseptin nimi.');
      return;
    }
    setError(null);
    onExtracted(parsed, text);
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-500">
        Liitä tähän resepti, jonka joku on jakanut sinulle esimerkiksi WhatsAppissa. Home ERP:n
        Jaa-napilla jaetut reseptit tunnistetaan kokonaan, muut parhaan mukaan.
      </p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={12}
        placeholder={'*Lohikeitto*\n\n4 annosta\n\n*Ainekset*\n- 400 g lohi\n- 2 dl kerma\n\n*Ohje*\n1. …'}
        className="w-full rounded-2xl ring-1 ring-cream-200 bg-white p-3 text-sm text-ink-700 focus:outline-none focus:ring-forest-400"
      />
      {error && (
        <div className="card p-3 bg-terracotta-50 ring-1 ring-terracotta-100 text-terracotta-600 text-sm">
          {error}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {canPaste && (
          <button type="button" onClick={pasteFromClipboard} className="btn-soft">
            <ClipboardPaste className="w-4 h-4" /> Liitä leikepöydältä
          </button>
        )}
        <button
          type="button"
          onClick={handleParse}
          disabled={!text.trim()}
          className="btn-primary disabled:opacity-50"
        >
          <FileText className="w-4 h-4" /> Lue resepti
        </button>
      </div>
    </div>
  );
}
