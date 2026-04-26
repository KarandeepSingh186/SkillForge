/**
 * Auth layout — bare shell with no sidebar.
 * Inherits globals.css from the root layout.
 */
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
