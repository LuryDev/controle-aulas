'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { erroDoArquivo, extensao, TIPOS_PERMITIDOS } from '@/lib/regras'
import { materialSchema } from '@/lib/schemas'
import { criarClienteNavegador } from '@/lib/supabase/browser'
import { avisar } from './Formulario'
import { Campo } from './ui'
import { OpcoesDeMaterial, type Opcoes } from './OpcoesDeMaterial'

const ACEITOS = Object.keys(TIPOS_PERMITIDOS).map((e) => `.${e}`).join(',')

// O arquivo vai direto do navegador para o Storage: a Vercel limita o corpo da requisição a 4,5 MB.
export function Upload({ alunoId, pastaAtual, ...opcoes }: Opcoes & { alunoId: string; pastaAtual?: string }) {
  const [progresso, setProgresso] = useState('')
  const router = useRouter()

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const dados = new FormData(form)
    const arquivos = dados.getAll('arquivos').filter((a): a is File => a instanceof File && a.name !== '')
    if (!arquivos.length) return avisar({ erro: 'Escolha pelo menos um arquivo.' })

    const db = criarClienteNavegador()
    const erros: string[] = []
    let enviados = 0

    for (const [i, arquivo] of arquivos.entries()) {
      setProgresso(`Enviando ${i + 1} de ${arquivos.length}…`)
      const invalido = erroDoArquivo(arquivo)
      if (invalido) {
        erros.push(invalido)
        continue
      }
      const nomeSemExtensao = arquivo.name.replace(/\.[^.]+$/, '')
      const meta = materialSchema.safeParse({
        // título digitado só vale quando é um arquivo; com vários, cada um usa o próprio nome
        titulo: (arquivos.length === 1 && String(dados.get('titulo') ?? '').trim()) || nomeSemExtensao.slice(0, 160),
        descricao: String(dados.get('descricao') ?? ''),
        pasta_id: String(dados.get('pasta_id') ?? ''),
        aula_id: String(dados.get('aula_id') ?? ''),
      })
      if (!meta.success) {
        erros.push(`${arquivo.name}: ${meta.error.issues[0].message}`)
        continue
      }

      const ext = extensao(arquivo.name)
      const caminho = `alunos/${alunoId}/${crypto.randomUUID()}.${ext}`
      const bucket = db.storage.from('materiais')
      try {
        // slice() troca o tipo informado pelo navegador pelo tipo aceito no bucket
        const upload = await bucket.upload(caminho, arquivo.slice(0, arquivo.size, TIPOS_PERMITIDOS[ext]))
        if (upload.error) throw upload.error
        const registro = await db.from('materiais').insert({
          ...meta.data,
          aluno_id: alunoId,
          caminho,
          nome_arquivo: arquivo.name,
          tamanho: arquivo.size,
        })
        if (registro.error) {
          await bucket.remove([caminho]) // sem registro, o arquivo ficaria órfão
          throw registro.error
        }
        enviados++
      } catch (erro) {
        console.error(erro)
        erros.push(`${arquivo.name}: falha no envio.`)
      }
    }

    setProgresso('')
    if (erros.length) {
      avisar({ erro: `${enviados} enviado(s). ${erros.join(' ')}` })
    } else {
      avisar({ ok: `${enviados} material(is) enviado(s).` })
      form.reset()
      form.closest('details')?.removeAttribute('open')
    }
    router.refresh()
  }

  return (
    <form onSubmit={enviar} method="post">
      <fieldset disabled={progresso !== ''} className="grid gap-3 sm:grid-cols-2">
        <Campo rotulo="Arquivos (até 10 MB cada)" className="sm:col-span-2">
          <input type="file" name="arquivos" multiple required accept={ACEITOS} className="input" />
        </Campo>
        <Campo rotulo="Título (só para envio de um arquivo)">
          <input name="titulo" maxLength={160} placeholder="Padrão: nome do arquivo" className="input" />
        </Campo>
        <Campo rotulo="Descrição (opcional)">
          <input name="descricao" maxLength={2000} className="input" />
        </Campo>
        <OpcoesDeMaterial {...opcoes} pastaId={pastaAtual} />
        <button className="btn">{progresso || 'Enviar'}</button>
      </fieldset>
    </form>
  )
}
