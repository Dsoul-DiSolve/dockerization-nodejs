import { useQuery } from '@tanstack/react-query';
import { Inbox } from 'lucide-react';
import { api } from '../../lib/api.js';

// Shown next to "check your e-mail" messages when the stack runs without Gmail credentials:
// e-mails are then delivered to the bundled demo inbox instead of real mailboxes.
export default function DemoMailNotice() {
  const { data } = useQuery({ queryKey: ['auth-config'], queryFn: () => api.get('/auth/config') });
  if (!data?.mailDemoUrl) return null;
  return (
    <p className="notice demo-mail">
      <Inbox size={18} />
      <span>
        Môi trường demo: email không được gửi ra ngoài mà nằm trong hộp thư demo.{' '}
        <a href={data.mailDemoUrl} target="_blank" rel="noreferrer">
          Mở hộp thư demo
        </a>
      </span>
    </p>
  );
}
