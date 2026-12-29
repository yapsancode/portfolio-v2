const shortcut = "flex min-w-0 flex-col items-center gap-1 border border-dotted border-transparent p-1 text-center hover:border-win-navy hover:bg-win-navy hover:text-white focus-visible:border-win-navy focus-visible:bg-win-navy focus-visible:text-white focus-visible:outline-none";

const games = [
  { name: "2048.exe", href: "/games/2048", icon: "bg-[url('/2048-icon.svg')]" },
  { name: "smash.exe", href: "/games/smash", icon: "bg-[url('/smash-icon.svg')]" },
  { name: "tehtarik.exe", href: "/games/teh-tarik", icon: "bg-[url('/teh-tarik-icon.svg')]" },
];

export default function GamesWindow() {
  return (
    <div className="flex h-full min-h-0 flex-col bg-win-face p-1">
      <div className="mb-1 flex shrink-0 items-center gap-2">
        <span className="shrink-0 font-pixel text-base">Address</span>
        <div className="bevel-in min-w-0 flex-1 truncate bg-white px-2 py-1 font-content text-xs">
          C:\isyraf\games
        </div>
      </div>

      <div className="bevel-in min-h-0 flex-1 overflow-auto bg-white">
        <div className="grid grid-cols-3 gap-3 p-3 sm:grid-cols-4">
          {games.map(({ name, href, icon }) => (
            <a key={name} href={href} aria-label={`Open ${name}`} className={shortcut}>
              <span aria-hidden="true" className={`size-12 bg-contain bg-no-repeat ${icon}`} />
              <span className="font-pixel text-base leading-none">{name}</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
