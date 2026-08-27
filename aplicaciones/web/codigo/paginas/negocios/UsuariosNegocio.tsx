import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Trash2 } from "lucide-react";
import type { MiembroNegocio, RolNegocio } from "@iviasense/tipos";
import { useSesion } from "../../contexto/SesionContexto";
import { Aviso, Boton, Campo } from "../../componentes/Formulario";
import { Cargando } from "../../componentes/Cargando";
import { ErrorPeticion, pedir } from "../../utilidades/cliente-api";

export function UsuariosNegocio() {
  const { idNegocio = "" } = useParams();
  const { usuario, negocios } = useSesion();

  const soyAdmin =
    negocios.find((n) => n.id === idNegocio)?.rolEnNegocio === "administrador";

  const [miembros, setMiembros] = useState<MiembroNegocio[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [correo, setCorreo] = useState("");
  const [rol, setRol] = useState<RolNegocio>("consulta");
  const [agregando, setAgregando] = useState(false);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setMiembros(
        await pedir<MiembroNegocio[]>(`/negocios/${idNegocio}/usuarios`),
      );
    } catch (err) {
      setError(err instanceof ErrorPeticion ? err.message : "No se pudo cargar");
    }
  }, [idNegocio]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function agregar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setAgregando(true);
    try {
      await pedir(`/negocios/${idNegocio}/usuarios`, {
        method: "POST",
        body: JSON.stringify({ correo, rol }),
      });
      setCorreo("");
      setRol("consulta");
      await cargar();
    } catch (err) {
      setError(err instanceof ErrorPeticion ? err.message : "No se pudo agregar");
    } finally {
      setAgregando(false);
    }
  }

  async function cambiarRol(idUsuario: string, nuevoRol: RolNegocio) {
    setError(null);
    try {
      await pedir(`/negocios/${idNegocio}/usuarios/${idUsuario}`, {
        method: "PATCH",
        body: JSON.stringify({ rol: nuevoRol }),
      });
      await cargar();
    } catch (err) {
      setError(err instanceof ErrorPeticion ? err.message : "No se pudo cambiar");
    }
  }

  async function quitar(idUsuario: string) {
    setError(null);
    try {
      await pedir(`/negocios/${idNegocio}/usuarios/${idUsuario}`, {
        method: "DELETE",
      });
      await cargar();
    } catch (err) {
      setError(err instanceof ErrorPeticion ? err.message : "No se pudo quitar");
    }
  }

  if (!miembros) return <Cargando texto="Cargando usuarios..." />;

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Usuarios del negocio</h1>
        <p className="text-sm opacity-70">
          Quien tiene acceso y con que rol.
        </p>
      </div>

      <Aviso texto={error} />

      {soyAdmin && (
        <form
          onSubmit={agregar}
          className="flex flex-wrap items-end gap-3 rounded-[var(--radius-tarjeta)] border border-[var(--borde)] bg-[var(--superficie)] p-5"
        >
          <div className="min-w-[16rem] flex-1">
            <Campo
              etiqueta="Correo de la persona (ya registrada)"
              type="email"
              required
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
            />
          </div>
          <label className="space-y-1 text-sm">
            <span className="font-medium">Rol</span>
            <select
              value={rol}
              onChange={(e) => setRol(e.target.value as RolNegocio)}
              className="block rounded-lg border border-[var(--borde)] bg-[var(--fondo)] px-3 py-2"
            >
              <option value="consulta">Consulta</option>
              <option value="administrador">Administrador</option>
            </select>
          </label>
          <Boton type="submit" cargando={agregando}>
            Dar acceso
          </Boton>
        </form>
      )}

      <div className="overflow-x-auto rounded-[var(--radius-tarjeta)] border border-[var(--borde)]">
        <table className="w-full text-sm">
          <thead className="bg-[var(--superficie)] text-left">
            <tr>
              <th className="px-4 py-3 font-semibold">Nombre</th>
              <th className="px-4 py-3 font-semibold">Correo</th>
              <th className="px-4 py-3 font-semibold">Rol</th>
              {soyAdmin && <th className="px-4 py-3" />}
            </tr>
          </thead>
          <tbody>
            {miembros.map((m) => {
              const soyYo = m.idUsuario === usuario?.id;
              return (
                <tr key={m.idUsuario} className="border-t border-[var(--borde)]">
                  <td className="px-4 py-3">
                    {m.nombre}
                    {soyYo && <span className="opacity-50"> (tu)</span>}
                  </td>
                  <td className="px-4 py-3 opacity-70">{m.correo}</td>
                  <td className="px-4 py-3">
                    {soyAdmin ? (
                      <select
                        value={m.rolEnNegocio}
                        onChange={(e) =>
                          cambiarRol(m.idUsuario, e.target.value as RolNegocio)
                        }
                        className="rounded-lg border border-[var(--borde)] bg-[var(--fondo)] px-2 py-1"
                      >
                        <option value="consulta">Consulta</option>
                        <option value="administrador">Administrador</option>
                      </select>
                    ) : m.rolEnNegocio === "administrador" ? (
                      "Administrador"
                    ) : (
                      "Consulta"
                    )}
                  </td>
                  {soyAdmin && (
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => quitar(m.idUsuario)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--borde)] px-2 py-1 text-xs hover:bg-[var(--fondo)]"
                      >
                        <Trash2 className="size-3.5" />
                        Quitar
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
