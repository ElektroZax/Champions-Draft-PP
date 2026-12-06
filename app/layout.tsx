import './globals.css';
import type { Metadata } from 'next';
export const metadata:Metadata={title:"Champion's Draft | CobbleAsia",description:'CobbleAsia competitive Pokémon auction platform'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
