"""Configuração do coletor de projetos industriais na América Latina.

Edite este arquivo para ajustar países, termos de busca, setores e câmbio.
"""

# ---------------------------------------------------------------------------
# Países monitorados: código -> (nome, idioma do Google News, região, ceid)
# ---------------------------------------------------------------------------
PAISES = {
    "BR": {"nome": "Brasil", "hl": "pt-BR", "gl": "BR", "ceid": "BR:pt-419", "lang": "pt"},
    "MX": {"nome": "México", "hl": "es-419", "gl": "MX", "ceid": "MX:es-419", "lang": "es"},
    "AR": {"nome": "Argentina", "hl": "es-419", "gl": "AR", "ceid": "AR:es-419", "lang": "es"},
    "CL": {"nome": "Chile", "hl": "es-419", "gl": "CL", "ceid": "CL:es-419", "lang": "es"},
    "CO": {"nome": "Colômbia", "hl": "es-419", "gl": "CO", "ceid": "CO:es-419", "lang": "es"},
    "PE": {"nome": "Peru", "hl": "es-419", "gl": "PE", "ceid": "PE:es-419", "lang": "es"},
    "UY": {"nome": "Uruguai", "hl": "es-419", "gl": "UY", "ceid": "UY:es-419", "lang": "es"},
    "PY": {"nome": "Paraguai", "hl": "es-419", "gl": "PY", "ceid": "PY:es-419", "lang": "es"},
    "EC": {"nome": "Equador", "hl": "es-419", "gl": "EC", "ceid": "EC:es-419", "lang": "es"},
    "BO": {"nome": "Bolívia", "hl": "es-419", "gl": "BO", "ceid": "BO:es-419", "lang": "es"},
    "CR": {"nome": "Costa Rica", "hl": "es-419", "gl": "CR", "ceid": "CR:es-419", "lang": "es"},
    "PA": {"nome": "Panamá", "hl": "es-419", "gl": "PA", "ceid": "PA:es-419", "lang": "es"},
    "DO": {"nome": "Rep. Dominicana", "hl": "es-419", "gl": "DO", "ceid": "DO:es-419", "lang": "es"},
    "GT": {"nome": "Guatemala", "hl": "es-419", "gl": "GT", "ceid": "GT:es-419", "lang": "es"},
}

# Nomes (e regiões/estados conhecidos) usados para identificar o país no texto.
# A ordem importa pouco: vence o país com mais ocorrências.
PISTAS_PAIS = {
    "BR": ["brasil", "brazil", "são paulo", "minas gerais", "paraná", "santa catarina", "rio grande do sul",
           "goiás", "bahia", "pernambuco", "espírito santo", "ceará", "mato grosso", "amazonas", "manaus",
           "rio de janeiro", "sorocaba", "anápolis", "camaçari", "suape"],
    "MX": ["méxico", "mexico", "nuevo león", "monterrey", "coahuila", "querétaro", "guanajuato", "jalisco",
           "chihuahua", "sonora", "puebla", "hidalgo", "edomex", "estado de méxico", "tamaulipas",
           "san luis potosí", "aguascalientes", "baja california", "saltillo", "ramos arizpe"],
    "AR": ["argentina", "buenos aires", "córdoba", "santa fe", "mendoza", "neuquén", "vaca muerta",
           "san juan", "salta", "jujuy", "catamarca", "rosario"],
    "CL": ["chile", "santiago de chile", "antofagasta", "valparaíso", "biobío", "atacama", "concón", "magallanes"],
    "CO": ["colombia", "bogotá", "medellín", "antioquia", "cali", "barranquilla", "cartagena", "transmilenio"],
    "PE": ["perú", "peru", "lima", "arequipa", "callao", "chilca", "cajamarca", "huachipa", "chancay"],
    "UY": ["uruguay", "uruguai", "montevideo"],
    "PY": ["paraguay", "paraguai", "asunción"],
    "EC": ["ecuador", "equador", "guayaquil", "quito"],
    "BO": ["bolivia", "bolívia", "santa cruz de la sierra", "la paz"],
    "CR": ["costa rica"],
    "PA": ["panamá", "panama"],
    "DO": ["república dominicana", "dominicana", "santo domingo"],
    "GT": ["guatemala"],
}

# ---------------------------------------------------------------------------
# Termos de busca por tipo de evento (o coletor monta a URL do Google News)
# ---------------------------------------------------------------------------
BUSCAS = {
    "pt": {
        "nova_planta": ['"nova fábrica"', '"nova planta" indústria', 'inaugura fábrica', 'construção de fábrica'],
        "investimento": ['anuncia investimento fábrica', 'investimento milhões ampliação fábrica',
                         'investirá bilhões indústria'],
        "concorrencia": ['"vence licitação" fornecimento', '"vence concorrência"', 'contrato de fornecimento vence',
                         'homologada vencedora licitação equipamentos'],
    },
    "es": {
        "nova_planta": ['"nueva planta"', 'inaugura planta', 'construcción de planta industrial'],
        "investimento": ['invertirá millones planta', 'anuncia inversión planta', 'ampliación de planta inversión'],
        "concorrencia": ['"gana licitación"', '"adjudica contrato" suministro', 'adjudicó licitación fabricante'],
    },
}

# Janela de tempo das buscas no Google News (operador when:)
JANELA_BUSCA = "30d"

# Notícias automáticas mais antigas do que isso são descartadas do painel
MAX_IDADE_DIAS = 365

# ---------------------------------------------------------------------------
# Setores industriais: o projeto só entra no painel se casar com algum setor
# ---------------------------------------------------------------------------
SETORES = {
    "Automotivo e autopeças": ["montadora", "automotiv", "veículo", "vehículo", "autopeça", "autoparte",
                               "carro", "caminhão", "camión", "ônibus elétrico", "picape", "ensambl"],
    "Ferroviário e mobilidade": ["trem", "trens", "tren ", "trenes", "metrô", "metro ", "ferrovi", "vagões",
                                 "material rodante", "bus eléctric", "buses eléctric", "autobuses", "brt"],
    "Mineração e metalurgia": ["mineração", "minería", "mina ", "cobre", "lítio", "litio", "siderúrg", "aço ",
                               "acero", "fundição", "fundición", "forja", "alumínio", "aluminio", "metalúrg"],
    "Energia e equipamentos elétricos": ["energia", "energía", "eólic", "solar", "transformador", "turbina",
                                         "subestação", "subestación", "hidrogênio", "hidrógeno", "baterias",
                                         "baterías", "motores elétricos", "motores eléctricos", "equipamentos elétricos",
                                         "equipos eléctricos"],
    "Petróleo, gás e petroquímica": ["petróleo", "petrobras", "pemex", "ypf", "refinaria", "refinería",
                                     "petroquím", "gás natural", "gas natural", "gnl", "fpso", "plataforma"],
    "Química e fertilizantes": ["químic", "fertiliz", "resina", "polímero", "plástico", "tintas", "pinturas"],
    "Alimentos e bebidas": ["alimento", "frigorífic", "laticínio", "lácteo", "cervej", "cervec", "bebida",
                            "ingrediente", "proteína", "café", "chocolate", "açúcar", "azúcar", "etanol"],
    "Papel e celulose": ["celulose", "celulosa", "papel", "embalagem", "embalaje", "envase"],
    "Farmacêutico e saúde": ["farmac", "medicamento", "vacina", "vacuna", "hospitalar", "dispositivos médicos"],
    "Eletroeletrônicos e tecnologia": ["eletrônic", "electrónic", "semicondutor", "semiconductor", "chip",
                                      "data center", "eletrodoméstic", "electrodoméstic", "linha branca"],
    "Aeroespacial e defesa": ["aeroespacial", "aeronave", "embraer", "avião", "avión", "defesa", "defensa"],
    "Materiais de construção": ["cimento", "cemento", "yeso", "gesso", "cerâmic", "cerámic", "vidro", "vidrio",
                                "drywall", "placas de"],
    "Máquinas e bens de capital": ["máquina", "maquinaria", "equipamento industrial", "bens de capital",
                                   "bienes de capital", "revestimentos", "revestimientos", "molinos", "tratores",
                                   "tractores", "implementos agrícolas"],
    "Têxtil e bens de consumo": ["têxtil", "textil", "calçado", "calzado", "brinquedo", "juguete", "cosmétic",
                                 "utensílio", "utensilio", "higiene", "móveis", "muebles"],
}

# Palavras que indicam que a notícia é sobre indústria/fabricação (reforço do filtro)
PISTAS_INDUSTRIA = ["fábrica", "fabrica", "planta", "indústria", "industria", "manufatura", "manufactura",
                    "fabricante", "produção", "producción", "complexo industrial", "parque industrial",
                    "fornecimento", "suministro", "unidade fabril"]

# Notícias com estes termos são descartadas (ruído comum)
EXCLUIR = ["planta medicinal", "plantas ornamentais", "horóscopo", "receita de", "receta de", "futebol",
           "fútbol", "novela", "planta baixa", "vaga de emprego para", "concurso público", "imóvel", "inmueble"]

# ---------------------------------------------------------------------------
# Câmbio aproximado para normalizar valores em milhões de US$ (atualize quando quiser)
# ---------------------------------------------------------------------------
CAMBIO_PARA_USD = {
    "USD": 1.0,
    "BRL": 1 / 5.40,
    "MXN": 1 / 18.5,
    "EUR": 1.08,
    "ARS": 1 / 1150,
    "CLP": 1 / 950,
    "COP": 1 / 3450,
    "PEN": 1 / 3.75,
    "UYU": 1 / 40,
}
