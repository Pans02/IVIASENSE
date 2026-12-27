// Diccionario en espanol: la fuente de verdad. "en.ts" debe tener exactamente
// la misma forma (lo exige el tipo MismaForma en contexto.tsx).

export const es = {
  comun: {
    inicio: "Inicio",
    guardar: "Guardar",
    guardando: "Guardando...",
    cancelar: "Cancelar",
    cerrar: "Cerrar",
    entendido: "Entendido",
    cargando: "Cargando...",
    comprobandoSesion: "Comprobando tu sesion...",
    campoNombre: "Nombre",
    campoCorreo: "Correo",
    campoClave: "Clave",
    accionPermanente: "Entiendo que esta accion es permanente.",
    cerrarNotificacion: "Cerrar notificacion",
    errorGenerico: "Algo salio mal. Intenta de nuevo.",
  },

  idioma: {
    cambiar: "Cambiar idioma",
    espanol: "Espanol",
    ingles: "Ingles",
  },

  cookies: {
    mensaje: "Usamos cookies propias necesarias para mantener tu sesion iniciada. No usamos cookies de publicidad ni de terceros.",
    aceptar: "Aceptar",
    verPrivacidad: "Politica de privacidad",
  },

  nav: {
    negocios: "Negocios",
    asistente: "Chat IVIA",
    cambiarNegocio: "Cambiar de negocio",
    miCuenta: "Mi cuenta",
    glosario: "Glosario",
    cerrarSesion: "Cerrar sesion",
  },

  acceso: {
    volverInicio: "Inicio",
    bienvenido: "Bienvenido de nuevo",
    entrarParaVer: "Entra para ver el resumen de tus negocios.",
    tituloVerificacion: "Verificacion en dos pasos",
    subtituloVerificacion: "Escribe el codigo de 6 digitos de tu app de autenticacion.",
    codigoVerificacion: "Codigo de verificacion",
    verificar: "Verificar",
    entrar: "Entrar",
    noSePudoIniciar: "No se pudo iniciar sesion",
    primeraVez: "¿Primera vez aqui?",
    creaTuCuenta: "Crea tu cuenta",

    registroTitulo: "Crea tu cuenta",
    registroSubtitulo: "Gratis. En un minuto puedes subir tu primer archivo.",
    claveMinimo: "Contraseña",
    aceptoParte1: "He leido y acepto la",
    aceptoPoliticaLink: "politica de privacidad",
    aceptoParte2: "y los",
    aceptoTerminosLink: "terminos y condiciones",
    aceptoParte3: ".",
    claveCorta: "La contraseña todavia no cumple todos los requisitos",
    claveRequisitos: "Tu contraseña debe tener:",
    reglasClave: {
      largo: "Al menos 7 caracteres",
      mayuscula: "Una letra mayuscula",
      minuscula: "Una letra minuscula",
      numero: "Un numero",
      simbolo: "Un simbolo (! ? # $ % ...)",
    },
    debesAceptarPrivacidad: "Debes aceptar la politica de privacidad para continuar",
    noSePudoCrearCuenta: "No se pudo crear la cuenta",
    crearCuenta: "Crear cuenta",
    yaTienesCuenta: "¿Ya tienes cuenta?",
    iniciarSesion: "Iniciar sesion",
  },

  privacidad: {
    titulo: "Politica de privacidad",
    subtitulo: "Como IVIASENSE trata tus datos personales y los de tu negocio.",
    apartados: [
      {
        titulo: "1. Responsable del tratamiento",
        lista: [],
        parrafos: [
          "IVIASENSE (en adelante, «la plataforma») es responsable del tratamiento de los datos personales que se recogen a traves de este servicio. Para cualquier consulta sobre tus datos puedes escribir a privacidad@iviasense.cl.",
        ],
      },
      {
        titulo: "2. Que datos tratamos y con que finalidad",
        lista: [
          "Datos de la cuenta (nombre, correo, contrasena cifrada): para crear tu cuenta, identificarte y protegerla. El telefono y la direccion son opcionales y solo se piden si tu quieres darlos.",
          "Datos de tus negocios (nombre, rubro, tamano, ubicacion, ano de inicio y los archivos de ventas que subas): para generar el analisis, las predicciones y el panel que solicitas. Todos salvo el nombre son opcionales.",
          "Datos de uso y seguridad (fecha e IP de inicio de sesion, registro de acciones): para detectar accesos indebidos y cumplir con nuestras obligaciones legales.",
        ],
        parrafos: [
          "No usamos tus datos para fines distintos de los aqui indicados ni los vendemos a terceros.",
        ],
      },
      {
        titulo: "3. Base legal y consentimiento",
        lista: [],
        parrafos: [
          "Tratamos tus datos con tu consentimiento, que otorgas al crear la cuenta, y para la ejecucion del servicio que contratas. Puedes retirar tu consentimiento en cualquier momento eliminando tu cuenta.",
        ],
      },
      {
        titulo: "4. Tus derechos (ARCOP)",
        parrafos: ["Conforme a la Ley N.º 19.628 y a la Ley N.º 21.719, tienes derecho a:"],
        lista: [
          "Acceso: obtener una copia de tus datos. Desde Mi cuenta → Descargar mis datos.",
          "Rectificacion: corregir tus datos. Desde Mi cuenta → Perfil.",
          "Cancelacion / supresion: borrar tu cuenta y tus datos. Desde Mi cuenta → Eliminar mi cuenta.",
          "Oposicion y portabilidad: escribiendo a la direccion de contacto. El archivo de descarga esta en formato JSON reutilizable.",
        ],
      },
      {
        titulo: "5. Conservacion",
        lista: [],
        parrafos: [
          "Conservamos tus datos mientras tengas una cuenta activa. Al eliminar la cuenta se borran tus negocios y sus datos. Algunos registros de auditoria pueden conservarse de forma anonimizada durante el plazo legal, para la seguridad del servicio.",
        ],
      },
      {
        titulo: "6. Seguridad",
        lista: [],
        parrafos: [
          "Aplicamos medidas tecnicas y organizativas: contrasenas cifradas con Argon2id, sesiones con revocacion, verificacion en dos pasos opcional, aislamiento de los datos de cada dueño, registro de auditoria, cifrado en transito (HTTPS) y control de acceso. Ningun sistema es infalible; ante un incidente que te afecte, te lo notificaremos.",
        ],
      },
      {
        titulo: "7. Cambios",
        lista: [],
        parrafos: [
          "Si cambiamos esta politica te avisaremos por correo o dentro de la plataforma antes de que los cambios entren en vigor.",
        ],
      },
    ],
    piePagina: "Borrador con fines academicos. Requiere revision de un abogado antes de un uso real.",
  },

  terminos: {
    titulo: "Terminos y condiciones",
    subtitulo: "Las reglas de uso de IVIASENSE.",
    apartados: [
      {
        titulo: "1. Aceptacion",
        lista: [],
        parrafos: [
          "Al crear una cuenta en IVIASENSE (en adelante, «la plataforma») aceptas estos terminos junto con la politica de privacidad. Si no estas de acuerdo, no debes usar el servicio.",
        ],
      },
      {
        titulo: "2. Que es el servicio",
        lista: [],
        parrafos: [
          "IVIASENSE es una herramienta de analisis de ventas para pequeños y medianos negocios: subes tus archivos de ventas y la plataforma calcula indicadores, tendencias y, mediante un asistente de inteligencia artificial, hallazgos y respuestas sobre tus propios datos.",
          "El analisis, las predicciones y las respuestas del asistente son orientativos: no reemplazan asesoria contable, financiera, legal ni tributaria profesional. Las decisiones sobre tu negocio son tuyas.",
        ],
      },
      {
        titulo: "3. Tu cuenta",
        lista: [
          "Eres responsable de mantener segura tu contraseña y de toda actividad realizada desde tu cuenta.",
          "Debes darnos informacion real al registrarte. No se permiten cuentas creadas para suplantar a otra persona o negocio.",
          "Puedes activar la verificacion en dos pasos desde Mi cuenta para mayor seguridad.",
        ],
        parrafos: [],
      },
      {
        titulo: "4. Tus datos y tus archivos",
        lista: [],
        parrafos: [
          "Los datos de tus negocios y los archivos que subas siguen siendo tuyos. Los usamos unicamente para prestarte el servicio (calcular tus indicadores y responder tus preguntas), segun se detalla en la politica de privacidad.",
          "Eres responsable de que los archivos que subas no contengan datos de terceros que no tengas derecho a tratar (por ejemplo, datos personales de clientes que excedan lo necesario para el analisis de ventas).",
        ],
      },
      {
        titulo: "5. Uso aceptable",
        lista: [
          "No usar la plataforma para actividades ilegales.",
          "No intentar acceder a datos de otro usuario o negocio que no te pertenezca.",
          "No intentar sobrecargar, interferir o comprometer la seguridad del servicio.",
          "No usar el asistente de IA para pedirle que ejecute acciones fuera de su proposito (solo puede leer y analizar los datos de tu propio negocio).",
        ],
        parrafos: [],
      },
      {
        titulo: "6. Disponibilidad y cambios en el servicio",
        lista: [],
        parrafos: [
          "IVIASENSE esta en desarrollo activo (proyecto academico) y puede cambiar, agregar o quitar funciones, o presentar interrupciones. Avisaremos con antelacion razonable ante cambios importantes cuando sea posible.",
        ],
      },
      {
        titulo: "7. Cierre de cuenta",
        lista: [],
        parrafos: [
          "Puedes eliminar tu cuenta en cualquier momento desde Mi cuenta; esto borra tus negocios y sus datos, sin poder deshacerse. Podemos suspender o cerrar una cuenta que incumpla estos terminos.",
        ],
      },
      {
        titulo: "8. Limitacion de responsabilidad",
        lista: [],
        parrafos: [
          "El servicio se entrega «tal cual». En la medida permitida por la ley, IVIASENSE no sera responsable por decisiones de negocio tomadas a partir del analisis o las respuestas del asistente, ni por perdidas indirectas derivadas del uso de la plataforma.",
        ],
      },
      {
        titulo: "9. Ley aplicable",
        lista: [],
        parrafos: [
          "Estos terminos se rigen por las leyes de la Republica de Chile. Cualquier controversia se somete a los tribunales competentes de Chile.",
        ],
      },
      {
        titulo: "10. Cambios a estos terminos",
        lista: [],
        parrafos: [
          "Si cambiamos estos terminos te avisaremos por correo o dentro de la plataforma antes de que los cambios entren en vigor.",
        ],
      },
    ],
    piePagina: "Borrador con fines academicos. Requiere revision de un abogado antes de un uso real.",
  },

  negocios: {
    creaTuPrimerNegocio: "Crea tu primer negocio",
    necesitasUnNegocio: "Necesitas un negocio para empezar a cargar datos y ver su resumen.",
    irANegocios: "Ir a negocios",
    bienvenida: (nombre: string) => (nombre ? `Hola, ${nombre} 👋` : "Hola 👋"),
    desdeAnio: (anio: number) => `Desde ${anio}`,
    tituloLista: "Negocios",
    subtituloConNegocios: "Abre uno para ver su resumen o edita su informacion.",
    subtituloSinNegocios: "Registra tu primer negocio para empezar.",
    nuevoNegocio: "Nuevo negocio",
    crearNegocio: "Crear negocio",
    agrupaDatos: "Un negocio agrupa los datos de una tienda o local. Puedes tener varios; cada uno lleva su propio historial.",
    sinDatosAun: "Sin datos aun",
    editarNegocioTitulo: "Editar negocio",
    editaOElimina: "Edita la informacion o elimina el negocio.",
    eliminarEsteNegocio: "Eliminar este negocio",
    seBorraNegocio: "Se borran el negocio, sus datos y su historial. No se puede deshacer.",
    eliminarNegocioBoton: "Eliminar negocio",
    eliminando: "Eliminando...",
    noSePudoEliminar: "No se pudo eliminar",
    noSePudoCargar: "No se pudo cargar",
    creadoExito: (nombre: string) => `«${nombre}» se creo correctamente`,
    eliminadoInfo: (nombre: string) => `«${nombre}» se elimino`,
    cambiosGuardados: "Cambios guardados",
    noSePudoCrear: "No se pudo crear el negocio",

    formularioAyuda: "Solo el nombre es obligatorio. El resto ayuda al asistente a comparar y predecir mejor; puedes completarlo cuando quieras.",
    campoNombreNegocio: "Nombre del negocio",
    campoNombreNegocioEj: "Cafeteria Central",
    campoSector: "Sector",
    campoRubro: "Rubro o actividad",
    campoRubroEj: "Escribe el rubro (ej. Reparacion de bicicletas)",
    campoRubroLibre: "Cual",
    campoTamano: "Tamano",
    sinEspecificar: "Sin especificar",
    campoAnioInicio: "Ano de inicio",
    campoRegion: "Region",
    campoComuna: "Comuna",
    eligeRegionPrimero: "Elige una region primero",
    campoMoneda: "Moneda",
    campoDescripcion: "Descripcion (opcional)",
    campoDescripcionEj: "Que vende, a quien, algo que lo distinga...",
    tamanos: {
      "1-5": "1 a 5 personas",
      "6-20": "6 a 20 personas",
      "21-50": "21 a 50 personas",
      "51+": "Mas de 50 personas",
    },
  },

  archivosNegocio: {
    titulo: (nombre: string) => `Archivos de ${nombre}`,
    subtitulo: "Todos los archivos que subiste a este negocio.",
    sinArchivos: "Todavia no subiste ningun archivo.",
    subirPrimero: "Subir tu primer archivo",
    subirOtro: "Subir otro archivo",
  },

  importar: {
    subirDatosTitulo: (nombre: string) => `Subir datos de ${nombre}`,
    subtitulo: "Un archivo de ventas en Excel (.xlsx, .xls) o CSV. Detectamos las columnas automaticamente.",
    arrastraOHazClic: "Arrastra tu archivo aqui o haz clic",
    formatosAceptados: ".csv, .xlsx o .xls · hasta 4 MB",
    procesandoArchivo: "Procesando el archivo...",
    soloFormatos: "Solo se admiten hojas de cálculo .csv, .xlsx o .xls (no videos, imágenes, PDF ni documentos).",
    archivoGrande: "El archivo supera los 4 MB. Si es una planilla muy grande, divídela en partes (por ejemplo, por año).",
    archivoVacio: "El archivo está vacío.",
    noSePudoSubir: "No se pudo subir el archivo",
    notaEtl: "En este paso solo se guarda y se leen las columnas. La limpieza de los datos y el calculo de indicadores llegan despues.",
  },

  resultadoImportacion: {
    volverResumen: "Resumen",
    tuArchivo: "Tu archivo",
    datosListos: "Tus datos ya estan listos",
    seLeyoBien: "El archivo se leyo bien",
    noSePudoLeer: "No se pudo leer el archivo",
    faltaPaso: "Falta un paso: limpiamos los datos y calculamos tus ventas, costos y margen.",
    procesarYCargar: "Procesar y cargar",
    // Semana 21: confirmar esto ANTES de procesar evita el bug real que
    // motivo el cambio - un archivo de gastos cargado como si fuera de
    // ventas inflaba ingresos y margen con dinero que en realidad salio del
    // negocio.
    tipoPregunta: "¿Este archivo es de ventas o de gastos/compras?",
    tipoVentas: "Ventas",
    tipoVentasDescripcion: "Dinero que entra a tu negocio",
    tipoGastos: "Gastos o compras",
    tipoGastosDescripcion: "Dinero que sale de tu negocio",
    tipoCargadoComo: (tipo: string) => `Cargado como: ${tipo}`,
    tipoSugeridoAviso: "Preseleccionado porque detectamos columnas tipicas de un archivo de gastos (ej. \"Centro de Costo\" o \"N Documento\") - revisa que sea correcto antes de procesar.",
    monedaDelArchivo: "¿En que moneda estan los montos de este archivo?",
    monedaDistinta: (monedaNegocio: string, monedaArchivo: string) =>
      `Tu negocio esta en ${monedaNegocio}, pero elegiste ${monedaArchivo} para este archivo. No se convierte automaticamente: los montos se cargaran tal cual vienen, mezclados con el resto de tus datos en ${monedaNegocio}. Esto puede distorsionar tus indicadores.`,
    entiendoMonedaDistinta: "Entiendo y quiero procesar el archivo igual.",
    seCargaronVentas: (n: string) => `Se cargaron ${n} ventas`,
    aTuNegocio: "a tu negocio.",
    noPudimosUsar: (n: number) => {
      const singular = n === 1;
      const fila = singular ? "fila" : "filas";
      const le = singular ? "le" : "les";
      return `No pudimos usar ${n.toLocaleString("es-ES")} ${fila}: ${le} falta algun dato (fecha, producto o cantidad) o su fecha esta fuera del periodo que tenemos cargado (2015-2035).`;
    },
    verResumenNegocio: "Ver el resumen de tu negocio",
    columnasDetectadas: (n: number) => `Columnas detectadas (${n})`,
    vistaPrevia: (n: number) => `Vista previa (primeras ${n} filas)`,
    paginaAnterior: "Anterior",
    paginaSiguiente: "Siguiente",
    paginaDe: (actual: number, total: number) => `Pagina ${actual} de ${total}`,
    verDatosOriginales: "Ver los datos originales del archivo",
    subirOtroArchivo: "Subir otro archivo",
    eliminarEsteArchivo: "Eliminar este archivo",
    seBorranArchivoYVentas: "Se borran el archivo y las ventas que cargo a tu negocio. No se puede deshacer.",
    seBorraArchivo: "Se borra el archivo. No se puede deshacer.",
    eliminarArchivoBoton: "Eliminar archivo",
    eliminandoArchivo: "Eliminando...",
    archivoEliminado: (nombre: string) => `«${nombre}» se elimino`,
    limpiandoYCargando: "Limpiando y cargando tus datos...",
    ventasCargadasA: (n: string) => `${n} ventas cargadas a tu negocio`,
    noSePudoProcesar: "No se pudo procesar el archivo",
  },

  panel: {
    resumenDe: (nombre: string) => `Resumen de ${nombre}`,
    editarNegocio: "Editar negocio",
    subirDatos: "Subir datos",
    eligeNegocio: "Elige un negocio",
    seleccionaCual: "Selecciona cual quieres ver. Podras cambiar desde la barra superior.",
    todaviaNoHayDatos: "Todavia no hay datos",
    sube1: "Sube un archivo de ventas en Excel o CSV. Detectamos las columnas, limpiamos los datos y calculamos tus ingresos, tu margen y tus productos.",
    archivosNoProcesados: "Tienes archivos subidos, pero ninguno se ha procesado todavia. Abre uno abajo y pulsa «Procesar y cargar».",
    cargandoResumen: "Cargando el resumen de tu negocio...",
    sinVentasEnRango: "Tus archivos ya estan procesados, pero no hay ventas en el periodo que estas mirando ahora mismo.",
    presetTreintaDias: "Ultimos 30 dias",
    presetNoventaDias: "Ultimos 90 dias",
    presetEsteAno: "Este ano",
    presetTodo: "Todo",
    todoElNegocio: "Todo el negocio",
    soloArchivo: (archivo: string) => `Solo ${archivo}`,
    resumenDelPeriodo: "Resumen del periodo",
    ayudaKpisTitulo: "Que significa cada numero",
    ayudaKpisTexto: "Ingresos: solo dinero que entro por ventas. Costos: incluye el costo de tus productos vendidos Y cualquier archivo que hayas cargado como \"Gastos o compras\". Margen: Ingresos menos Costos - tu ganancia real del periodo.",
    kpiIngresos: "Ingresos",
    kpiMargen: "Margen",
    kpiCostos: "Costos",
    kpiTicketPromedio: "Gasto promedio",
    ventasUnidad: (n: number) => `${n.toLocaleString("es-ES")} ventas`,
    sobreIngresos: (p: string) => `${p} sobre ingresos`,
    sinCostoCargado: "Sin costo cargado",
    enElPeriodo: "en el periodo",
    porVenta: "por venta",
    verificarConChat: "¿Alguna cifra no te cuadra? Pregúntale al Chat IVIA — responde mirando estos mismos datos, nunca inventa un numero.",
    alertaPerdida: "Estas vendiendo con perdida en este periodo: el costo supera al ingreso.",
    alertaMargenBajo: (p: string) => `Margen bajo: solo el ${p} de lo vendido queda como ganancia.`,
    alertaBuenMargen: (p: string) => `Buen margen: el ${p} de lo vendido queda como ganancia.`,
    productoDestacado: (direccion: string, nombre: string, cantidad: string) =>
      `En este periodo, tu producto ${direccion} vendido es ${nombre}, con ${cantidad} unidades.`,
    masVendido: "mas",
    menosVendido: "menos",
    alertaConcentracion: (n: number, total: number, p: string) =>
      `El ${p} de tus ingresos viene de ${n} de tus ${total} productos.`,
    // "dias" ahora es un umbral calculado a partir de tu propio historial
    // (Semana 23), no un numero fijo igual para cualquier archivo - por eso
    // el texto dice "ultimamente" primero, y el numero exacto queda como
    // dato de apoyo entre parentesis.
    alertaEstancados: (n: number, dias: number) =>
      `${n} ${n === 1 ? "producto no se ha vendido ultimamente" : "productos no se han vendido ultimamente"} (mas de ${dias} dias, segun tu propio historial):`,
    ingresosPorMes: "Ingresos por mes",
    ingresosPorSemana: "Ingresos por semana",
    porMes: "Por mes",
    porSemana: "Por semana",
    sinTendencia: "No hay suficientes datos en este rango para una tendencia.",
    productosTitulo: "Productos",
    masVendidos: "Mas vendidos",
    menosVendidos: "Menos vendidos",
    sinProductos: "No hay productos en este rango.",
    columnaProducto: "Producto",
    columnaCantidad: "Cantidad",
    columnaIngresos: "Ingresos",
    columnaMargen: "Margen",
    columnaMargenUnitario: "Ganancia por unidad",
    paginaAnterior: "Anterior",
    paginaSiguiente: "Siguiente",
    paginaDe: (actual: number, total: number) => `Pagina ${actual} de ${total}`,
    verArchivosSubidos: (n: number) => `Ver mis archivos subidos (${n})`,
    filas: (n: number) => `${n.toLocaleString("es-ES")} filas`,
    ingresosPorDiaSemana: "Ingresos por dia de la semana",
    diaMasVentas: (dia: string) => `Tu mejor dia es ${dia}.`,
    concentracionTitulo: "De donde vienen tus ingresos",
    otros: "Otros",
    vsPeriodoAnterior: "vs. periodo anterior",
    dias: ["Dom", "Lun", "Mar", "Mie", "Jue", "Vie", "Sab"],
    // Nombre completo, para las predicciones de dia de la semana (Semana 20):
    // "Lun" del grafico queda mal en una oracion. Plural aparte (no se arma
    // agregando una "s" a mano): varios dias ya terminan en "s" en singular.
    diasCompletos: ["Domingo", "Lunes", "Martes", "Miercoles", "Jueves", "Viernes", "Sabado"],
    diasPlural: ["Domingos", "Lunes", "Martes", "Miercoles", "Jueves", "Viernes", "Sabados"],
    sucursalTitulo: "Ventas por sucursal",
    medioPagoTitulo: "Ventas por medio de pago",
    columnaSucursal: "Sucursal",
    columnaMedioPago: "Medio de pago",
    columnaVentas: "Ventas",
    verMasDetalle: "Ver mas detalle",
    ayudaTendenciaTitulo: "Como leer este grafico",
    ayudaTendenciaTexto: "Suma tus ingresos por mes o por semana, para ver si tu negocio va creciendo o cayendo con el tiempo.",
    ayudaConcentracionTitulo: "Como leer este grafico",
    ayudaConcentracionTexto: "Muestra que productos generan la mayor parte de tus ingresos. Una torta muy concentrada en pocos colores significa que dependes mucho de esos productos.",
    ayudaDiaSemanaTitulo: "Como leer este grafico",
    ayudaDiaSemanaTexto: "Suma tus ingresos segun el dia de la semana en que ocurrio la venta, para saber que dias conviene reforzar stock o personal.",
    ayudaProductosTitulo: "Como leer esta tabla",
    ayudaProductosTexto: "El margen es la ganancia total de ese producto en el periodo; la ganancia por unidad es cuanto deja cada venta individual, sin importar cuanto se vendio en total.",
    // Semana 22: pedido explicito de tener un "?" en cada modulo, no solo en
    // los graficos - hallazgos y predicciones son los dos que mas generan
    // dudas de "¿esto de donde sale?", asi que son los que mas lo necesitan.
    ayudaHallazgosTitulo: "De donde salen los hallazgos",
    ayudaHallazgosTexto: "Los genera la IA mirando tus indicadores ya calculados (ventas, margenes, productos, dias de la semana) justo despues de procesar un archivo. Nunca inventa un numero: si un dato no alcanza para una conclusion honesta, simplemente no aparece.",
    ayudaPrediccionesTitulo: "De donde salen las predicciones",
    ayudaPrediccionesTexto: "A diferencia de los hallazgos, esto NO es la IA opinando: son calculos matematicos directos sobre tus propios datos (promedios, comparacion entre periodos). Si no hay suficiente historial para una prediccion real, se avisa en vez de inventar un numero.",
  },

  cuenta: {
    tituloMiCuenta: "Mi cuenta",
    subtitulo: "Tus datos, tu seguridad y tu privacidad.",

    perfilTitulo: "Perfil",
    perfilDescripcion: "Como apareces en la plataforma. El telefono y la direccion son opcionales.",

    aparienciaTitulo: "Apariencia",
    aparienciaDescripcion: "Elige como se ve la plataforma en este dispositivo.",
    temaClaro: "Claro",
    temaOscuro: "Oscuro",
    campoTelefono: "Telefono (opcional)",
    campoDireccion: "Direccion (opcional)",
    campoDireccionEj: "Calle, numero, comuna",
    guardarCambios: "Guardar cambios",
    perfilActualizado: "Perfil actualizado",

    claveTitulo: "Contrasena",
    claveDescripcion: "Al cambiarla se cierran tus otras sesiones.",
    claveNuevaCorta: "La nueva contraseña todavia no cumple todos los requisitos",
    claveIgualActual: "La nueva contraseña debe ser distinta de la actual",
    campoClaveActual: "Contrasena actual",
    campoClaveNueva: "Nueva contrasena (minimo 8)",
    cambiarContrasena: "Cambiar contrasena",
    claveCambiada: "Contrasena cambiada. Se cerraron las otras sesiones.",
    noSePudoCambiar: "No se pudo cambiar",

    dosFactoresTitulo: "Verificacion en dos pasos",
    dosFactoresDescripcion: "Un codigo de tu app de autenticacion, ademas de la contrasena.",
    activada: "Activada",
    desactivada: "Desactivada",
    desactivar: "Desactivar",
    activar: "Activar",
    pasoEscanear: "1. Escanea este codigo con Google Authenticator, Authy o similar.",
    codigoQrAlt: "Codigo QR para la app de autenticacion",
    oIntroduceClave: "O introduce esta clave a mano:",
    pasoEscribirCodigo: "2. Escribe el codigo de 6 digitos que muestra la app.",
    confirmar: "Confirmar",
    escribeCodigoParaDesactivar: "Escribe un codigo actual para confirmar que quieres desactivarla.",
    dosFactoresActivada: "Verificacion en dos pasos activada",
    dosFactoresDesactivada: "Verificacion en dos pasos desactivada",
    codigoIncorrecto: "Codigo incorrecto",
    noSePudoIniciar: "No se pudo iniciar",

    datosTitulo: "Tus datos",
    datosDescripcion: "Descarga una copia de todo lo que guardamos de ti.",
    descargarDatos: "Descargar mis datos (JSON)",
    preparandoDescarga: "Preparando descarga...",
    descargaIniciada: "Descarga iniciada",
    noSePudoDescargar: "No se pudo descargar",

    eliminarCuentaTitulo: "Eliminar mi cuenta",
    eliminarCuentaDescripcion: "Se borran tu cuenta, tus negocios y sus datos. No se puede deshacer.",
    eliminarMiCuenta: "Eliminar mi cuenta",
    eliminandoCuenta: "Eliminando cuenta...",
  },

  asistente: {
    titulo: "Chat IVIA",
    subtituloGeneral: "Tu espacio para conversar sobre tus negocios, en lenguaje normal y sin vueltas. Los hallazgos y predicciones automaticos estan en el panel.",
    conversaciones: "Conversaciones",
    colapsarBarra: "Colapsar barra lateral",
    expandirBarra: "Expandir barra lateral",
    elegirNegocioChat: "¿Sobre que negocio quieres preguntar?",
    sinConversacionesAun: "Todavia no tienes conversaciones. Crea una para empezar.",
    pestanaHallazgos: "Hallazgos",
    pestanaPredicciones: "Predicciones",
    pestanaConversacion: "Conversacion",
    datosCalculados: "Calculado con tus datos",
    hallazgosDescripcion: "Lo que el asistente encontrara en tus datos, en frases claras.",
    prediccionesDescripcion: "Como podrian ir las ventas y que pasaria si cambias algo.",
    pruebaAPreguntar: (negocio: string) => `Prueba a preguntar sobre ${negocio}`,
    placeholderChat: "Escribe tu pregunta sobre este negocio...",
    piePagina: "El asistente solo ve los datos del negocio seleccionado. Nunca ejecuta acciones por su cuenta: solo analiza, responde y recomienda.",
    cargandoConversacion: "Cargando conversacion...",
    conversacionVacia: "Todavia no has preguntado nada. Prueba con una de estas:",
    pensando: "Pensando...",
    esperaMedia: "Revisando los datos de tu negocio...",
    esperaLarga: "Tu pregunta necesita varios cálculos, por eso tarda un poco más. Puede demorar hasta 2 minutos.",
    avisoPreguntaLarga: "Las preguntas largas o con varias partes pueden tardar más en responder.",
    errorChat: "No se pudo obtener una respuesta. Intenta de nuevo.",
    preguntaLarga: (n: number) => `Tu pregunta tiene ${n} caracteres y el máximo es 500. Resúmela un poco o divídela en dos preguntas.`,
    contadorPregunta: (n: number, max: number) => `${n} / ${max} caracteres`,
    nuevaConversacion: "Nueva conversacion",
    conversacionSinTitulo: "Conversacion nueva",
    eliminarConversacion: "Eliminar esta conversacion",
    errorConversacion: "No se pudo completar la accion. Intenta de nuevo.",
    cupoRestante: (n: number) =>
      n === 1 ? "Te queda 1 pregunta hoy" : `Te quedan ${n} preguntas hoy`,
    cupoAgotado: "Alcanzaste tu limite de preguntas de hoy. Vuelve mañana.",
    generadoAutomaticamente: "Generado automaticamente",
    hallazgosCargando: "Buscando hallazgos...",
    hallazgosVacio: "Todavia no hay hallazgos. Sube y procesa un archivo para que el asistente encuentre patrones en tus datos.",
    hallazgos: [
      {
        titulo: "Concentracion de la ganancia",
        texto: "El 70 % de tu margen vendra de unos pocos productos; el resto casi no aporta.",
      },
      {
        titulo: "Estacionalidad semanal",
        texto: "Se detectan dias y franjas horarias con ventas mucho mas bajas de lo normal.",
      },
      {
        titulo: "Promociones a perdida",
        texto: "Algunas ofertas se venden por debajo de su costo real una vez descontados los insumos.",
      },
      {
        titulo: "Productos estancados",
        texto: "Articulos con stock que llevan semanas sin rotar y ocupan capital.",
      },
    ],
    // Predicciones reales (Semana 18): calculadas a partir de los propios
    // datos del negocio (utilidades/predicciones.ts), no texto fijo igual
    // para cualquier negocio.
    // Semana 19: la proyeccion se separo en su propia tarjeta visual
    // (TarjetaProyeccionIngresos) en vez de una sola oracion larga con los
    // 3 numeros mezclados - estas son las etiquetas cortas de cada bloque.
    prediccionIngresosTitulo: "Ingresos estimados del proximo mes",
    prediccionCentralEtiqueta: "Estimacion central",
    prediccionConservadorEtiqueta: "Conservador",
    prediccionOptimistaEtiqueta: "Optimista",
    prediccionIngresosPie: "Segun como vienen tus ultimos meses.",
    prediccionRangoAria: (conservador: string, optimista: string) =>
      `Rango estimado: entre ${conservador} y ${optimista}`,
    prediccionSinDatosTitulo: "Aun no hay suficiente historial",
    prediccionSinDatosTexto: "Con al menos 2 meses de ventas cargados vas a ver aqui una proyeccion real del proximo mes, no un numero generico.",
    prediccionSubiendoTitulo: (nombre: string) => `${nombre} viene en alza`,
    prediccionSubiendoTexto: (pct: string) => `${pct} mas unidades que en el periodo anterior. Asegurate de tener stock suficiente.`,
    prediccionNuevoTendenciaTexto: (cantidad: string) => `Vendiste ${cantidad} unidades este periodo, cuando antes practicamente no se vendia. Es un producto para seguir de cerca.`,
    prediccionBajandoTitulo: (nombre: string) => `${nombre} viene en baja`,
    prediccionBajandoTexto: (pct: string) => `${pct} menos unidades que en el periodo anterior. Una promocion podria reactivarlo antes de que siga cayendo.`,
    prediccionEstancadosTitulo: "Oportunidad de descuento",
    prediccionEstancadosTexto: (nombre: string, extra: number) =>
      extra > 0
        ? `${nombre} y ${extra} producto${extra === 1 ? "" : "s"} mas llevan tiempo sin venderse. Una oferta podria mover ese stock antes de que pierda valor.`
        : `${nombre} lleva tiempo sin venderse. Una oferta podria mover ese stock antes de que pierda valor.`,
    prediccionSinRiesgosTitulo: "Sin señales de riesgo por ahora",
    prediccionSinRiesgosTexto: "No se detectan caidas fuertes en ningun producto en este periodo.",
    // Semana 20: mas angulos reales para las predicciones (margen, dias de
    // la semana, dependencia de un solo producto) - cada uno con su propio
    // umbral en predicciones.ts, para no mostrar mas tarjetas sin que digan
    // algo de utilidad.
    prediccionMargenTitulo: "Margen estimado del proximo mes",
    prediccionMargenPie: "Tu margen no viene creciendo al mismo ritmo que tus ingresos - vale la pena revisar tus costos.",
    // "dia" ya llega armado (singular para el fuerte, plural para el debil,
    // ver diasCompletos/diasPlural mas abajo) - concatenar una "s" a mano
    // rompe nombres que ya terminan en "s" (Lunes, Martes, Miercoles...).
    prediccionDiaFuerteTitulo: (dia: string) => `Prepárate para el ${dia}`,
    prediccionDiaFuerteTexto: (monto: string) =>
      `Es tu dia mas fuerte, con ${monto} en promedio. Asegura stock y personal suficiente ese dia.`,
    prediccionDiaDebilTitulo: (dia: string) => `Impulsa tus ${dia}`,
    prediccionDiaDebilTexto: "Es tu dia mas flojo de la semana. Una promocion o un recordatorio a tus clientes podria subir las ventas justo ese dia.",
    prediccionRiesgoConcentracionTitulo: "Dependes mucho de un solo producto",
    prediccionRiesgoConcentracionTexto: (nombre: string, pct: string) =>
      `${nombre} genera el ${pct} de tus ingresos de este periodo. Si sus ventas cayeran, tu facturacion total se veria muy afectada - conviene asegurar su stock o diversificar.`,
    ejemplosPregunta: [
      "¿Como van las ventas frente al mes pasado?",
      "¿Que producto me deja menos ganancia?",
      "¿Que deberia cambiar esta semana?",
      "¿Cuando conviene hacer una promocion?",
      "¿Que dias y horas vendo menos?",
    ],
    verGlosario: "¿Alguna palabra no se entiende? Mira el glosario",
  },

  glosario: {
    titulo: "Glosario",
    subtitulo: "Palabras que puedes ver en el panel o en el asistente, explicadas simple. Lo ideal es que nunca lo necesites — esta aqui por si acaso.",
    categorias: [
      {
        titulo: "Plata y ventas",
        terminos: [
          { palabra: "Ingresos", definicion: "Toda la plata que entra por vender, antes de descontar nada." },
          { palabra: "Costos", definicion: "Lo que te cuesta a ti tener el producto (lo que le pagas a tu proveedor, por ejemplo)." },
          { palabra: "Margen (o ganancia)", definicion: "Lo que de verdad te queda: ingresos menos costos." },
          { palabra: "Ganancia por unidad", definicion: "Cuanto te queda de ganancia por cada unidad que vendes de un producto (distinto de la ganancia total, que tambien depende de cuanto vendiste)." },
          { palabra: "Gasto promedio", definicion: "Cuanto gasta en promedio cada cliente cuando te compra." },
          { palabra: "Moneda", definicion: "En que plata estan tus numeros (pesos chilenos, dolares, etc.)." },
        ],
      },
      {
        titulo: "Tu negocio",
        terminos: [
          { palabra: "Producto estancado", definicion: "Un producto que antes vendias y hace tiempo no se vende nada." },
          { palabra: "Rubro (o sector)", definicion: "El tipo de negocio que tienes (ej. cafeteria, ferreteria, ropa)." },
          { palabra: "Sucursal", definicion: "Cada local distinto de tu negocio, si tienes mas de uno." },
          { palabra: "Medio de pago", definicion: "Como te pagan tus clientes: efectivo, tarjeta, transferencia." },
          { palabra: "Stock (o inventario)", definicion: "Cuanto te queda de un producto sin vender todavia." },
        ],
      },
      {
        titulo: "El panel y el asistente",
        terminos: [
          { palabra: "Indicador", definicion: "Un numero que resume algo de tu negocio, como tus ventas del mes." },
          { palabra: "Tendencia", definicion: "Si algo va subiendo, bajando o se mantiene igual con el tiempo." },
          { palabra: "Periodo", definicion: "El rango de fechas que estas mirando (ej. este mes, esta semana)." },
          { palabra: "Comparacion con el rubro", definicion: "Ver si te va mejor o peor que otros negocios parecidos al tuyo." },
          { palabra: "Hallazgo", definicion: "Una idea que el asistente encontro solo en tus datos, sin que le preguntes." },
          { palabra: "Conversacion (o chat)", definicion: "Cada hilo de preguntas y respuestas que tienes con el asistente." },
          { palabra: "Cupo", definicion: "Cuantas preguntas te quedan para hacerle al asistente hoy." },
        ],
      },
    ],
  },

  inicio: {
    irAMisNegocios: "Ir a mis negocios",
    iniciarSesion: "Iniciar sesion",
    crearCuenta: "Crear cuenta",
    kicker: "Analitica con asistente de IA",
    heroTitulo1: "Tus datos, convertidos en",
    heroTitulo2: "decisiones",
    heroTexto: "Sube el Excel de tu negocio y IVIASENSE te muestra, en lenguaje claro, donde ganas, donde pierdes y que conviene cambiar esta semana.",
    empezarGratis: "Empezar gratis",
    yaTengoCuenta: "Ya tengo cuenta",
    cadaNegocioSoloDueno: "Cada negocio, solo para su dueno",
    excelYCsv: "Excel y CSV, sin instalar nada",

    maquetaResumenDe: "Resumen · Cafeteria Central",
    maquetaMarzo: "Marzo",
    maquetaIngresos: "Ingresos",
    maquetaMargen: "Margen",
    maquetaUnidades: "Unidades",
    maquetaHallazgo: "Las tardes de martes venden un",
    maquetaHallazgo2: "40 % menos",
    maquetaHallazgo3: ". Una promo de 16 a 19 h podria recuperar ~",
    maquetaHallazgo4: "$300",
    maquetaHallazgo5: "al mes.",

    comoFunciona: "Como funciona",
    comoFuncionaTitulo: "De la hoja de calculo a la accion, en tres pasos",
    pasos: [
      {
        paso: "01",
        titulo: "Sube tus ventas",
        texto: "Arrastra tu archivo de Excel o CSV. IVIASENSE detecta las columnas y limpia los datos por ti.",
      },
      {
        paso: "02",
        titulo: "El asistente analiza",
        texto: "Cruza precios, costos, fechas y productos para encontrar lo que de verdad mueve tu resultado.",
      },
      {
        paso: "03",
        titulo: "Ves que hacer",
        texto: "Un resumen claro con las dos o tres decisiones que mas te conviene tomar ahora.",
      },
    ],

    hallazgosReales: "Hallazgos reales",
    hallazgosTitulo: "Cuatro tipos de cosas que IVIASENSE encuentra",
    hallazgosTexto: "Cada negocio es distinto, pero los patrones se repiten. Estos son ejemplos reales del tipo de hallazgo que vas a ver.",
    diapositivas: [
      {
        chip: "Productos",
        titulo: "Tu producto mas vendido no es el mas rentable",
        texto: 'El "combo desayuno" lidera en unidades, pero tras restar insumos su margen real es de solo 6 %. Subir su precio un 8 % sumaria ~$120 al mes.',
      },
      {
        chip: "Dias de la semana",
        titulo: "Las tardes de martes venden 40 % menos",
        texto: "Una promocion acotada de 16 a 19 h ese dia podria recuperar cerca de $300 al mes, sin tocar el resto de la semana.",
      },
      {
        chip: "Margenes",
        titulo: "Dos promociones se venden a perdida",
        texto: "Se ven bien en el total vendido, pero descontando costos dejan margen negativo. Retirarlas suma unos $450 al mes.",
      },
      {
        chip: "Clientes",
        titulo: "Un cliente que vuelve vale 3 veces mas",
        texto: "El 20 % de tus compradores genera el 55 % de tus ingresos. Un mensaje simple de fidelizacion podria subir sus visitas al mes.",
      },
    ],
    hallazgoAnterior: "Hallazgo anterior",
    siguienteHallazgo: "Siguiente hallazgo",
    irAlHallazgo: (n: number) => `Ir al hallazgo ${n}`,

    elAsistente: "El asistente",
    asistenteTitulo: "Preguntale a tu negocio con tus palabras",
    asistenteTexto: "No hace falta saber de graficos ni de formulas. Escribes una pregunta normal y recibes una respuesta corta, con el numero y con la recomendacion.",
    asistenteLista: [
      "Explica el porque, no solo el cuanto",
      "Propone un cambio concreto y su efecto estimado",
      "Solo ve los datos de tu negocio",
    ],
    chatPregunta: "¿Que producto me deja menos ganancia?",
    chatRespuesta1: "El",
    chatRespuestaComboDesayuno: "combo desayuno",
    chatRespuesta2: ". Se vende mucho, pero tras restar insumos su margen es del",
    chatRespuesta3: "6 %",
    chatRespuesta4: ". Si subes el precio un 8 % las ventas casi no bajan y ganarias unos",
    chatRespuesta5: "120 $ mas al mes",
    chatRespuesta6: ".",

    laDiferencia: "La diferencia",
    diferenciaTitulo: "Menos cifras de adorno, mas motivos para actuar",
    diferenciaTexto: "Cualquier hoja de calculo te dice cuanto vendiste. IVIASENSE te dice que hacer distinto manana.",
    unDatoSinMas: "Un dato sin mas",
    citaDatoSinMas: "«Este mes hiciste 1.284 ventas por 48.210 $.»",
    datoSinMasTexto: "Esta bien saberlo, pero no cambia nada.",
    unHallazgoUtil: "Un hallazgo util",
    citaHallazgoUtil: "«El 70 % de tu ganancia viene de 4 productos. Dos de tus promociones se venden a perdida: quitarlas suma ~450 $ al mes.»",
    hallazgoUtilTexto: "Esto si te dice donde poner el foco.",

    ctaTitulo: "Empieza con el Excel que ya tienes",
    ctaTexto: "Crea tu cuenta, sube un archivo y descubre en minutos que esta frenando tu negocio.",
    crearCuentaGratis: "Crear cuenta gratis",

    footerTexto: "Plataforma de analisis para negocios pequenos · 2026",
  },
} as const;

export type Traducciones = typeof es;
