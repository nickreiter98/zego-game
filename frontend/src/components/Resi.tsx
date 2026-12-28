// What Resi says, with her portrait.
import Avatar from './Avatar';

export default function Resi({ text, wrong }: { text: string; wrong?: boolean }) {
  return (
    <section className={wrong ? 'resi wrong' : 'resi'} aria-label="Resi erklärt" aria-live="polite">
      <div className="portrait"><Avatar seat={1} /></div>
      <p>{text}</p>
    </section>
  );
}
