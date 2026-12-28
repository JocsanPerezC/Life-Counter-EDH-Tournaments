import { Component, type ReactNode } from 'react';
import { RotateCw } from 'lucide-react';
import { TextsContext } from '@/i18n';

/** Si algo falla, ofrece volver a la mesa en vez de dejar la pantalla en blanco. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  static contextType = TextsContext;
  declare context: React.ContextType<typeof TextsContext>;
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const t = this.context;
    return (
      <main className="crash" role="alert">
        <h1>{t.crashTitle}</h1>
        <p>{t.crashText}</p>
        <button type="button" className="button is-primary" onClick={() => location.reload()}>
          <RotateCw aria-hidden="true" />
          {t.crashAction}
        </button>
      </main>
    );
  }
}
