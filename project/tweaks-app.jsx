/* =========================================================================
   Tweaks island — applies live theme controls to the static page.
   ========================================================================= */
const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "palette": "ink",
  "accent": "#2f6bef",
  "displayFont": "Archivo",
  "motion": true
}/*EDITMODE-END*/;

const ACCENTS = ["#e2542c", "#2f6bef", "#1f9d57", "#7b4ddb", "#c8862f"];
const DISPLAY_FONTS = {
  "Bricolage": "'Bricolage Grotesque', sans-serif",
  "Archivo":   "'Archivo', sans-serif"
};

function TweaksApp() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);

  React.useEffect(() => {
    const r = document.documentElement;
    r.setAttribute('data-palette', t.palette);
    r.setAttribute('data-motion', t.motion ? 'on' : 'off');
    r.style.setProperty('--font-display', DISPLAY_FONTS[t.displayFont] || DISPLAY_FONTS.Bricolage);
    if (t.palette === 'mono') {
      r.style.removeProperty('--accent'); // let the monochrome palette rule win
    } else {
      r.style.setProperty('--accent', t.accent);
    }
  }, [t.palette, t.accent, t.displayFont, t.motion]);

  return (
    <TweaksPanel title="Tweaks">
      <TweakSection label="Palette" />
      <TweakRadio label="Theme" value={t.palette}
        options={['paper', 'ink', 'mono']}
        onChange={(v) => setTweak('palette', v)} />
      <TweakColor label="Accent" value={t.accent}
        options={ACCENTS}
        onChange={(v) => setTweak('accent', v)} />

      <TweakSection label="Type" />
      <TweakRadio label="Display font" value={t.displayFont}
        options={['Bricolage', 'Archivo']}
        onChange={(v) => setTweak('displayFont', v)} />

      <TweakSection label="Motion" />
      <TweakToggle label="Animations & parallax" value={t.motion}
        onChange={(v) => setTweak('motion', v)} />
    </TweaksPanel>
  );
}

(function mount() {
  const el = document.getElementById('tweaks-root');
  if (!el) return;
  ReactDOM.createRoot(el).render(<TweaksApp />);
})();
