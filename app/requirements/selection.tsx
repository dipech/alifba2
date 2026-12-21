import { useEffect, useState, type RefObject } from 'react';
import { MessageSquarePlus } from 'lucide-react';
import { selectedFragments, type Fragment } from '../../lib/requirements/annotations';

type SelectionAction = { fragments: Fragment[]; top: number; left: number };

export function SelectionButton({ root, compose }: {
  root: RefObject<HTMLElement | null>; compose: (fragments: Fragment[]) => void;
}) {
  const [action, setAction] = useState<SelectionAction>();
  useEffect(() => {
    let frame = 0;
    function update() {
      const selection = document.getSelection();
      if (!selection?.rangeCount || selection.isCollapsed || !root.current) return setAction(undefined);
      const range = selection.getRangeAt(0);
      if (!root.current.contains(range.commonAncestorContainer)) return setAction(undefined);
      const rect = range.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return setAction(undefined);
      const fragments = selectedFragments(root.current, range);
      if (!fragments.length) return setAction(undefined);
      const top = rect.top > 145 ? rect.top - 52 : Math.min(rect.bottom + 10, innerHeight - 60);
      setAction({ fragments, top, left: Math.max(100, Math.min(innerWidth - 100, rect.left + rect.width / 2)) });
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    }
    function shortcuts(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        document.getSelection()?.removeAllRanges();
        setAction(undefined);
      } else if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        const selection = document.getSelection();
        if (selection?.rangeCount && root.current) {
          const fragments = selectedFragments(root.current, selection.getRangeAt(0));
          if (fragments.length) { event.preventDefault(); compose(fragments); }
        }
      }
    }
    document.addEventListener('keydown', shortcuts);
    document.addEventListener('selectionchange', schedule);
    document.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', shortcuts);
      document.removeEventListener('selectionchange', schedule);
      document.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
    };
  }, [root, compose]);

  return action && <button className="primary selection-button" type="button"
    style={{ top: action.top, left: action.left }} onMouseDown={e => e.preventDefault()}
    onClick={() => compose(action.fragments)}>
    <MessageSquarePlus size={17} />Комментировать
  </button>;
}
