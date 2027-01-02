const pic = (f: string) => `${import.meta.env.BASE_URL}brand/${f}.png`;
export const Mark = ({ size = 32 }: { size?: number }) => <img className="mark" src={pic("mark")} style={{ height: size }} alt="" draggable={false} />;
export const Brand = () => <><Mark /><img className="brand-name" src={pic("name")} alt="Mapster" draggable={false} /></>;
