import Link from 'next/link';
import Icon from '@/components/ui/Icon';

/* EM1 · Rewards · empty (528:103886), EM2 · Friends · empty (528:103947),
   EM3 · Journal · empty (528:104008): Mylo in a disc, a line, one button.
   Exported for the screens that own those lists: the friends list and the
   journal render EM2 and EM3 when they are empty, the treats list EM1.
   `compact` drops the outer padding to sit inside another screen. */

function Empty({ art, title, sub, cta, icon, href, onClick, compact }: {
  art: string; title: string; sub: string; cta: string; icon: string; href?: string; onClick?: () => void; compact?: boolean;
}) {
  const btn = <><Icon name={icon} size={20} />{cta}</>;
  return (
    <section className={`rw-empty${compact ? ' is-compact' : ''}`}>
      <span className="rw-empty-disc"><img src={art} alt="" width={126} height={151} /></span>
      <h2 className="rw-empty-title">{title}</h2>
      <p className="rw-empty-sub">{sub}</p>
      {href ? <Link href={href} className="btn-primary rw-empty-btn">{btn}</Link>
        : <button type="button" className="btn-primary rw-empty-btn" onClick={onClick}>{btn}</button>}
    </section>
  );
}

export function FriendsEmpty({ href = '/friends/add', onClick, compact }: { href?: string; onClick?: () => void; compact?: boolean }) {
  return <Empty art="/figma/rewards/mylo-love.svg" title="Mylo is better with friends" sub="Add 2 friends to unlock the Photo studio."
                cta="Invite a friend" icon="rewards/i-user-plus" href={onClick ? undefined : href} onClick={onClick} compact={compact} />;
}

