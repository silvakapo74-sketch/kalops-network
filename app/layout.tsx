import "@fontsource-variable/inter";
import "./globals.css";
export const metadata = {
  title: "Kalops Network | Área de revenda",
  description:
    "Acompanhe as vendas com seu cupom, sua rede e suas comissões Kalops.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
