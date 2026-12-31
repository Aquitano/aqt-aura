const PATHS = {
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
    back: 'M15 18l-6-6 6-6',
    open: 'M9 18l6-6-6-6',
    enter: 'M20 5v6a3 3 0 0 1-3 3H5M9 10l-4 4 4 4',
    remove: 'M6 6l12 12M18 6L6 18',
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
} as const;

interface IconProps {
    readonly name: keyof typeof PATHS;
}

export function Icon({ name }: IconProps) {
    return (
        <svg className="icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path d={PATHS[name]} />
        </svg>
    );
}
