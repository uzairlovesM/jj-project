import { permanentRedirect } from 'next/navigation';

export default function TagsPage(): never {
  permanentRedirect('/topics');
}
