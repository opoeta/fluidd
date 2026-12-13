// Metodo usado pela Central K2 (aba Nivelamento) para ler o estado na hora,
// sem esperar o proximo flush da assinatura.
declare namespace Moonraker {
  export interface Methods {
    'printer.objects.query': {
      params: {
        objects: Record<string, string[] | null>
      },
      result: {
        eventtime: number,
        status: Record<string, Record<string, any> | undefined>
      }
    }
  }
}
