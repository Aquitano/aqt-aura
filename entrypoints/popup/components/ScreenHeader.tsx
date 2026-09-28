interface ScreenHeaderProps {
    readonly title: string;
    readonly onBack: () => void;
}

export function ScreenHeader({ title, onBack }: ScreenHeaderProps) {
    return (
        <div className="sub-header">
            <button className="back-btn" onClick={onBack} type="button">
                <span aria-hidden="true" className="back-btn-icon">
                    ←
                </span>
                <span>Back</span>
            </button>
            <h2>{title}</h2>
        </div>
    );
}
