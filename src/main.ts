import createGame from './Game'

const container = document.getElementById('game')
if (!container) throw new Error('Missing #game container')

createGame(container, 800, 800)
