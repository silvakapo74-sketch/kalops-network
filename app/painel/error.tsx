"use client";
export default function ErrorPanel({ reset }: { reset: () => void }) {
  return (
    <section className="card section" role="alert">
      <h2>Não foi possível carregar o painel</h2>
      <p>Verifique sua conexão e tente novamente.</p>
      <button className="btn outline" onClick={reset}>
        Tentar novamente
      </button>
    </section>
  );
}
