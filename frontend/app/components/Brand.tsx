import Image from 'next/image';

/** Identidad de la aplicación: logo y título, para la entrada y el inicio de sesión. */
export function Brand() {
  return (
    <header className="space-y-4 text-center">
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <Image
          src="/logo.png"
          alt="Logo de la Universidad Politécnica de San Luis Potosí"
          width={2000}
          height={791}
          loading="eager"
          className="mx-auto h-auto w-full max-w-xs"
        />
      </div>
      <h1 className="space-y-1 uppercase">
        <span className="block text-lg font-semibold text-blueupslp sm:text-xl">
          Universidad Politécnica de San Luis Potosí
        </span>
        <span className="block border-t-4 border-orangeupslp pt-2 text-2xl font-bold text-blueA sm:text-3xl">
          Sistema de Tutorías
        </span>
        <span className="block text-sm font-medium text-slate-600">Materia de Sistemas Virtuales</span>
      </h1>
    </header>
  );
}
