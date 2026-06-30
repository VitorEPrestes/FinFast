import { Component } from 'react'
import { AlertTriangle } from 'lucide-react'

export default class ErrorBoundary extends Component {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[400px] text-[var(--muted-foreground)]">
          <AlertTriangle size={48} className="mb-4 text-amber-400" />
          <p className="text-lg font-semibold text-[var(--foreground)]">Algo deu errado</p>
          <p className="text-sm mt-1">Ocorreu um erro inesperado nesta página.</p>
          <button
            onClick={() => this.setState({ hasError: false })}
            className="btn-primary mt-4"
          >
            Tentar novamente
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
