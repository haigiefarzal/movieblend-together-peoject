import { notFound } from 'next/navigation';

/** Path apa pun yang nggak ada di bawah locale → not-found.tsx locale (bukan 404 polos Next). */
export default function CatchAll() {
  notFound();
}
