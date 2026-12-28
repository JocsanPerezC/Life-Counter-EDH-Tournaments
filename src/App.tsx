import { useEffect, useState } from 'react';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { CounterScreen } from '@/features/counter/CounterScreen';
import { LANGUAGES, TextsContext } from '@/i18n';
import { SETTINGS_KEY, loadSettings } from '@/lib/settings';
import { writeStored } from '@/lib/storage';

export function App() {
  const [settings, setSettings] = useState(loadSettings);
  useEffect(() => {
    writeStored(SETTINGS_KEY, settings);
    document.documentElement.lang = settings.language;
    document.documentElement.dataset.animations = settings.animations ? 'on' : 'off';
  }, [settings]);
  return (
    <TextsContext value={LANGUAGES[settings.language].texts}>
      <ErrorBoundary>
        <CounterScreen settings={settings} onSettings={setSettings} />
      </ErrorBoundary>
    </TextsContext>
  );
}
