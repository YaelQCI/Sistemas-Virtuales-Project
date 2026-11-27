import Link from 'next/link';

export default function HomePage() {
  return (
    <main>
      <h1>Sistema de administración de tutorías</h1>
      <p>Universidad Politécnica de San Luis Potosí</p>
      <p>
        Bienvenido. <Link href="/login">Inicie sesión</Link> para continuar.
      </p>
    </main>
  );
}
