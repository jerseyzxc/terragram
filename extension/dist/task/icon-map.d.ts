export type IconInfo = {
    id: string;
    title: string;
    emoji: string;
    file: string;
};
export declare function getIconForType(type: string): {
    iconKey: string;
    base64?: string;
    emoji: string;
    title: string;
};
