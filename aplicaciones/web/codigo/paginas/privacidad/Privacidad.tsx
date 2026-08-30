// Politica de privacidad. Pagina publica, enlazada desde el registro.
// Redactada segun la Ley 19.628 y la Ley 21.719 de Chile. Requiere revision
// legal antes de un uso real en produccion.

import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

function Apartado({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-8">
      <h2 className="text-[1.05rem] font-semibold">{titulo}</h2>
      <div className="mt-2 space-y-2 text-[0.92rem] text-[var(--texto-tenue)]">
        {children}
      </div>
    </section>
  );
}

export function Privacidad() {
  return (
    <main className="mx-auto max-w-[46rem] px-6 py-14">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-[0.8rem] font-medium text-[var(--texto-debil)] hover:text-[var(--texto)]"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Inicio
      </Link>

      <h1 className="titulo-pagina mt-5 text-[1.6rem]">Politica de privacidad</h1>
      <p className="sub-pagina">
        Como IVIASENSE trata tus datos personales y los de tu negocio.
      </p>

      <Apartado titulo="1. Responsable del tratamiento">
        <p>
          IVIASENSE (en adelante, «la plataforma») es responsable del tratamiento
          de los datos personales que se recogen a traves de este servicio. Para
          cualquier consulta sobre tus datos puedes escribir a{" "}
          <span className="font-medium text-[var(--texto)]">
            privacidad@iviasense.cl
          </span>
          .
        </p>
      </Apartado>

      <Apartado titulo="2. Que datos tratamos y con que finalidad">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <b>Datos de la cuenta</b> (nombre, correo, contrasena cifrada): para
            crear tu cuenta, identificarte y protegerla. El telefono y la
            direccion son <b>opcionales</b> y solo se piden si tu quieres darlos.
          </li>
          <li>
            <b>Datos de tus negocios</b> (nombre, rubro, tamano, ubicacion, ano
            de inicio y los archivos de ventas que subas): para generar el
            analisis, las predicciones y el panel que solicitas. Todos salvo el
            nombre son opcionales.
          </li>
          <li>
            <b>Datos de uso y seguridad</b> (fecha e IP de inicio de sesion,
            registro de acciones): para detectar accesos indebidos y cumplir con
            nuestras obligaciones legales.
          </li>
        </ul>
        <p>
          No usamos tus datos para fines distintos de los aqui indicados ni los
          vendemos a terceros.
        </p>
      </Apartado>

      <Apartado titulo="3. Base legal y consentimiento">
        <p>
          Tratamos tus datos con tu <b>consentimiento</b>, que otorgas al crear
          la cuenta, y para la <b>ejecucion del servicio</b> que contratas. Puedes
          retirar tu consentimiento en cualquier momento eliminando tu cuenta.
        </p>
      </Apartado>

      <Apartado titulo="4. Tus derechos (ARCOP)">
        <p>
          Conforme a la Ley N.º 19.628 y a la Ley N.º 21.719, tienes derecho a:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <b>Acceso</b>: obtener una copia de tus datos. Desde{" "}
            <i>Mi cuenta → Descargar mis datos</i>.
          </li>
          <li>
            <b>Rectificacion</b>: corregir tus datos. Desde{" "}
            <i>Mi cuenta → Perfil</i>.
          </li>
          <li>
            <b>Cancelacion / supresion</b>: borrar tu cuenta y tus datos. Desde{" "}
            <i>Mi cuenta → Eliminar mi cuenta</i>.
          </li>
          <li>
            <b>Oposicion y portabilidad</b>: escribiendo a la direccion de
            contacto. El archivo de descarga esta en formato JSON reutilizable.
          </li>
        </ul>
      </Apartado>

      <Apartado titulo="5. Conservacion">
        <p>
          Conservamos tus datos mientras tengas una cuenta activa. Al eliminar la
          cuenta se borran tus negocios y sus datos. Algunos registros de
          auditoria pueden conservarse de forma anonimizada durante el plazo
          legal, para la seguridad del servicio.
        </p>
      </Apartado>

      <Apartado titulo="6. Seguridad">
        <p>
          Aplicamos medidas tecnicas y organizativas: contrasenas cifradas con
          Argon2id, sesiones con revocacion, verificacion en dos pasos opcional,
          aislamiento de los datos de cada dueño, registro de auditoria, cifrado
          en transito (HTTPS) y control de acceso. Ningun sistema es infalible;
          ante un incidente que te afecte, te lo notificaremos.
        </p>
      </Apartado>

      <Apartado titulo="7. Cambios">
        <p>
          Si cambiamos esta politica te avisaremos por correo o dentro de la
          plataforma antes de que los cambios entren en vigor.
        </p>
      </Apartado>

      <p className="mt-10 text-[0.8rem] text-[var(--texto-debil)]">
        Borrador con fines academicos. Requiere revision de un abogado antes de
        un uso real.
      </p>
    </main>
  );
}
