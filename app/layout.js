import './globals.css';
import Link from 'next/link';
export const metadata = { title: 'Competition Registration', description: 'Register for the Programming or Film Making track' };
export const viewport = { width: 'device-width', initialScale: 1 };
export default function Layout({ children }) {
  return <html lang="en"><body>
    <header><Link href="/" className="logo">Competition<span>.reg</span></Link><nav><Link href="/board">Solo board</Link><Link href="/status">My status</Link></nav></header>
    <main>{children}</main></body></html>;
}
