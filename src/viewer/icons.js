const paths={
  search:'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  compare:'M3 5h6v14H3zM15 5h6v14h-6zM12 2v20',
  filter:'M3 6h5m4 0h9M3 17h10m4 0h4M8 4h4v4H8zM13 15h4v4h-4z',
  down:'M5 9l7 7 7-7',
  sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M19 5l-1.5 1.5M5 19l1.5-1.5M19 19l-1.5-1.5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  light:'M9 18v-2a7 7 0 1 1 6 0v2zM10 21h4',
  cube:'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M12 2v5M3 17l9-5 9 5',
  spin:'M6 8C1 9 1 15 8 16c10 2 16-4 12-7l-4-2m0 0v5m0-5 5-2M12 4v16',
  focus:'M3 9V4h5M21 9V4h-5M3 15v5h5m13-5v5h-5M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  ruler:'M2 16 16 2l6 6L8 22zM6 12l3 3m1-7 3 3m1-7 3 3',
  expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  file:'M5 3h10l4 4v14H5zM9 12h6m-6 4h4'
}
export const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>'
