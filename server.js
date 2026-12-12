const express = require('express');
const http = require('http');
const { Server } = require("socket.io");
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Раздаем файлы сайта (твой index.html)
app.use(express.static(__dirname));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Хранилище для комнат
let rooms = {}; 

io.on('connection', (socket) => {
    console.log('Игрок подключился:', socket.id);

    // Создание комнаты
    socket.on('createRoom', (roomId) => {
        if (rooms[roomId]) {
            socket.emit('errorMsg', 'Комната с таким кодом уже существует');
            return;
        }
        rooms[roomId] = { players: [socket.id], host: socket.id };
        socket.join(roomId);
        socket.emit('roomCreated', roomId);
    });

    // Подключение к комнате
    socket.on('joinRoom', (roomId) => {
        if (!rooms[roomId]) {
            socket.emit('errorMsg', 'Комната не найдена');
            return;
        }
        if (rooms[roomId].players.length >= 2) {
            socket.emit('errorMsg', 'В комнате уже 2 игрока');
            return;
        }
        rooms[roomId].players.push(socket.id);
        socket.join(roomId);
        
        // Оповещаем обоих, что игра началась
        io.to(roomId).emit('gameStarted', { host: rooms[roomId].host });
    });

    // Передача хода от одного игрока другому
    socket.on('move', (data) => {
        socket.to(data.roomId).emit('opponentMove', data.move);
    });

    // Если кто-то закрыл вкладку
    socket.on('disconnect', () => {
        console.log('Игрок отключился:', socket.id);
        for (let roomId in rooms) {
            const room = rooms[roomId];
            if (room.players.includes(socket.id)) {
                io.to(roomId).emit('errorMsg', 'Соперник отключился');
                delete rooms[roomId];
                break;
            }
        }
    });
});

// Запуск сервера
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`✅ Сервер запущен на порту ${PORT}`);
});