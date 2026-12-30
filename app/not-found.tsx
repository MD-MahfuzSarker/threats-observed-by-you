import Link from "next/link";

export default function NotFound() {
  return <main><h1>Page not found</h1><p>This page does not exist, or the threat was removed.</p><Link className="button" href="/">Go to the start page</Link></main>;
}
