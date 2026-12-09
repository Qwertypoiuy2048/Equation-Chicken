
const createButton = document.querySelector('.create-game');
createButton.addEventListener('click', function () {
    // Shows the new game options when the "Create" button is clicked
    document.querySelector(".play-local" ).classList.remove("hidden");
    document.querySelector(".play-online").classList.remove("hidden");
    document.querySelector(".join-game"  ).classList.add("hidden");
    document.querySelector(".create-game").classList.add("hidden");
});

const join_button = document.querySelector(".join-game");
join_button.addEventListener("submit", async function (event) {
    event.preventDefault();
    // Attempts to join a game with the provided game code
    const gameCode = document.querySelector("#join-game-code").value.trim().toUpperCase();

    if (!EquationChickenRoom.isValidCode(gameCode)) {
        showError('Invalid Room code.');
        return;
    }

    try {
    const result = await EquationChickenRoom.joinRoom(gameCode);

        EquationChickenRoom.saveRoomContext(result);

        // Doing this again but with more search thingys
        const url = new URL('game.html', window.location.href);

        url.searchParams.set('mode', 'online');
        url.searchParams.set('roomId', result.room.id);
        url.searchParams.set('roomCode', result.room.room_code);

        window.location.assign(url.href);
    } catch (error) {
        showError(error);
    }

});


const play_L_button = document.querySelector(".play-local");
play_L_button.addEventListener("click", function () {
    // makes a new blank game
    const state = EquationChicken.createState();
    EquationChickenRoom.saveState(state);

    // this one's kinda cool, it pulls the current url, then adds game.html
    const url = new URL('game.html', window.location.href);
    // then this one adds the search details to be local
    url.searchParams.set('mode', 'local');
    // then this one reloads with the new url
    window.location.assign(url.href);
});


const play_O_button = document.querySelector(".play-online");
play_O_button.addEventListener("click", async function () {
    try {
        // makes a new blank game
        const state = EquationChicken.createState();

        const result = await EquationChickenRoom.createRoom(state);

        EquationChickenRoom.saveRoomContext(result);

        // Doing this again but with more search thingys
        const url = new URL('game.html', window.location.href);

        url.searchParams.set('mode', 'online');
        url.searchParams.set('roomId', result.room.id);
        url.searchParams.set('roomCode', result.room.room_code);
        
        window.location.assign(url.href);
    } catch (error) {
        showError(error);
    }
});

const errorBox = document.querySelector("#errors")
function showError(error){
    errorBox.classList.remove("hidden")
    // AI's help making this more accessible
    const message = error instanceof Error ? error.message : String(error);
    errorBox.textContent = message;
}
