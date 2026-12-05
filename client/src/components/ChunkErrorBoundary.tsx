import { Component, type ReactNode } from "react";
import { ErrorState } from "@/components/PageState";

const KEY = "snowman_reloaded_for_chunk";

// O código de cada página só é descarregado quando é aberta. Depois de uma publicação,
// os ficheiros antigos deixam de existir: quem tinha o site aberto recebe a versão nova.
export class ChunkErrorBoundary extends Component<{ language: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    const isChunk = /dynamically imported module|Importing a module script failed|error loading dynamically|Failed to fetch/i.test(error.message);
    // Recarrega uma só vez, para nunca entrar num ciclo.
    if (isChunk && !sessionStorage.getItem(KEY)) {
      sessionStorage.setItem(KEY, "1");
      window.location.reload();
    }
  }

  componentDidMount() {
    // Página carregada com sucesso: a próxima falha pode voltar a recarregar.
    setTimeout(() => sessionStorage.removeItem(KEY), 10000);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="mx-auto max-w-xl px-4 pb-16 pt-28">
        <ErrorState language={this.props.language} onRetry={() => window.location.reload()} />
      </div>
    );
  }
}
