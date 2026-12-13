"""Consulta SQLite somente leitura; backup consistente pela API do protótipo."""
import argparse
import json
import os
from pathlib import Path
import sqlite3
import urllib.request

BASE = Path(os.environ['LOCALAPPDATA']) / 'SmartParkingPrototipo'
QUERIES = {
    'Vagas': 'SELECT id, status, ticketId FROM spots ORDER BY id',
    'Tickets': 'SELECT id, placa, status, entradaTs FROM tickets ORDER BY entradaTs DESC LIMIT 100',
    'Fila': 'SELECT position, ticketId FROM waiting_queue ORDER BY position',
    'Eventos': 'SELECT * FROM parking_events ORDER BY id DESC LIMIT 100',
    'Leituras': 'SELECT * FROM hardware_readings ORDER BY id DESC LIMIT 100',
    'Tabelas': "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name",
}


def query(path, sql):
    if not path.is_file():
        raise FileNotFoundError(f'Banco não encontrado: {path}. Inicie o sistema primeiro.')
    with sqlite3.connect(path.resolve().as_uri() + '?mode=ro', uri=True, timeout=5) as conn:
        conn.execute('PRAGMA query_only=ON')
        cursor = conn.execute(sql)
        columns = [c[0] for c in cursor.description or []]
        return columns, cursor.fetchmany(500)


def backup():
    settings = json.loads((BASE / 'config.json').read_text(encoding='utf-8-sig'))
    request = urllib.request.Request('http://localhost:3000/api/banco/backup', data=b'',
        headers={'x-hardware-key': settings['HARDWARE_API_KEY']}, method='POST')
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)


def gui(path):
    import tkinter as tk
    from tkinter import ttk, messagebox
    root = tk.Tk()
    root.title('Smart Parking — consulta do banco (somente leitura)')
    root.geometry('1100x650')
    ttk.Label(root, text=f'Banco: {path}', wraplength=1050).pack(anchor='w', padx=10, pady=8)
    bar = ttk.Frame(root)
    bar.pack(fill='x', padx=10)
    sql = tk.Text(root, height=5)
    sql.pack(fill='x', padx=10, pady=8)
    frame = ttk.Frame(root)
    frame.pack(fill='both', expand=True, padx=10)
    tree = ttk.Treeview(frame, show='headings')
    scroll_y = ttk.Scrollbar(frame, orient='vertical', command=tree.yview)
    scroll_x = ttk.Scrollbar(frame, orient='horizontal', command=tree.xview)
    tree.configure(yscrollcommand=scroll_y.set, xscrollcommand=scroll_x.set)
    tree.grid(row=0, column=0, sticky='nsew')
    scroll_y.grid(row=0, column=1, sticky='ns')
    scroll_x.grid(row=1, column=0, sticky='ew')
    frame.rowconfigure(0, weight=1)
    frame.columnconfigure(0, weight=1)
    status = tk.StringVar(value='Escolha uma consulta. As alterações do sistema aparecem ao atualizar.')
    ttk.Label(root, textvariable=status).pack(anchor='w', padx=10, pady=8)

    def run(statement=None):
        if statement:
            sql.delete('1.0', 'end')
            sql.insert('1.0', statement)
        try:
            columns, rows = query(path, sql.get('1.0', 'end').strip())
            tree.delete(*tree.get_children())
            tree['columns'] = columns
            for col in columns:
                tree.heading(col, text=col)
                tree.column(col, width=170, stretch=False)
            for row in rows:
                tree.insert('', 'end', values=['' if v is None else str(v) for v in row])
            status.set(f'{len(rows)} linhas exibidas; limite de 500 por consulta. Somente leitura.')
        except Exception as exc:
            messagebox.showerror('Consulta não executada', str(exc))

    def make_backup():
        try:
            messagebox.showinfo('Backup concluído', backup()['arquivo'])
        except Exception as exc:
            messagebox.showerror('Backup não concluído', f'Confira se o modo físico está ativo.\n{exc}')

    for name, statement in QUERIES.items():
        ttk.Button(bar, text=name, command=lambda s=statement: run(s)).pack(side='left', padx=2)
    ttk.Button(bar, text='Executar / Atualizar', command=run).pack(side='left', padx=2)
    ttk.Button(bar, text='Backup físico', command=make_backup).pack(side='left', padx=2)
    run(QUERIES['Vagas'])
    root.mainloop()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--banco', type=Path, default=BASE / 'smartparking-hardware.db')
    parser.add_argument('--sql')
    parser.add_argument('--backup', action='store_true')
    args = parser.parse_args()
    if args.backup:
        print(json.dumps(backup(), ensure_ascii=False, indent=2))
    elif args.sql:
        columns, rows = query(args.banco, args.sql)
        print(json.dumps([dict(zip(columns, row)) for row in rows], ensure_ascii=False, indent=2))
    else:
        gui(args.banco)


if __name__ == '__main__':
    main()
