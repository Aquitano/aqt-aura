import type { YoutubeToggles } from '@/utils/storage';
import type { YoutubeElement } from '@/utils/youtube';

interface CollapsibleSectionProps {
    readonly title: string;
    readonly items: readonly YoutubeElement[];
    readonly toggles: YoutubeToggles;
    readonly isOpen: boolean;
    readonly onToggleOpen: () => void;
    readonly onToggleItem: (id: string, enabled: boolean) => void;
}

export function CollapsibleSection({
    title,
    items,
    toggles,
    isOpen,
    onToggleOpen,
    onToggleItem,
}: CollapsibleSectionProps) {
    return (
        <div className="category-section">
            <button
                type="button"
                className={`category-header ${isOpen ? 'open' : ''}`}
                onClick={onToggleOpen}
                aria-expanded={isOpen}
            >
                <h3>{title}</h3>
                <span className="chevron" aria-hidden="true">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                        <path
                            d="M6 9L12 15L18 9"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                </span>
            </button>

            {isOpen && (
                <div className="toggles-grid">
                    {items.map((element) => (
                        <label key={element.id} className="toggle-item">
                            <span className="toggle-label">{element.label}</span>
                            <span className="switch">
                                <input
                                    type="checkbox"
                                    checked={toggles[element.id] === true}
                                    onChange={(e) => onToggleItem(element.id, e.target.checked)}
                                />
                                <span className="slider" />
                            </span>
                        </label>
                    ))}
                </div>
            )}
        </div>
    );
}
