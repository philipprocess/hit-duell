/* Zustand der Wiedergabe, getrennt abgelegt, damit Ablauf und Musik ihn beide lesen können */
/* free: Der Browser hat den Ton auf diesem Gerät freigegeben. late: so viele Millisekunden nach allen anderen hat der Song hier eingesetzt. bad: Songs in Folge, die hier nicht liefen */
export const M = { st: 'idle', id: '', err: '', help: '', free: false, late: 0, set: false, k: '', bad: 0 };
