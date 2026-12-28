import type { ReactNode } from "react";
import Icon from "./Icon";

interface Props {
  sectionId: string;
  kicker: string;
  title: string;
  summary?: ReactNode;
  open: boolean;
  onToggle: () => void;
  className?: string;
  children: ReactNode;
}

export default function CollapsibleSidebarSection({
  sectionId,
  kicker,
  title,
  summary,
  open,
  onToggle,
  className = "",
  children,
}: Props) {
  const bodyId = `${sectionId}-body`;
  return (
    <section
      className={`sidebar-panel ${open ? "is-open" : "is-collapsed"} ${className}`}
    >
      <button
        type="button"
        className="sidebar-section-toggle"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={onToggle}
      >
        <span className="sidebar-section-title">
          <span className="section-kicker">{kicker}</span>
          <strong>{title}</strong>
        </span>
        <span className="sidebar-section-tail">
          {summary}
          <span className="sidebar-chevron" aria-hidden="true">
            <Icon name="chevron" size={15} />
          </span>
        </span>
      </button>
      {open && (
        <div id={bodyId} className="sidebar-section-body">
          {children}
        </div>
      )}
    </section>
  );
}
