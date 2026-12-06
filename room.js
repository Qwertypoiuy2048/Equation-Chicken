// const playLocalButton = document.querySelector(".play-local")
// const playOnlineButton = document.querySelector(".play-online")
// const joinGameButton = document.querySelector(".join-game")
// const createGameButton = document.querySelector(".create-game")
// const gameCode = document.querySelector("#join-game-code")

// import EquationChicken from room-adapter.js
// import EquationChickenRoom from room-adapter.js


const createButton = document.querySelector('.create-game');
createButton.addEventListener('click', function () {
    // Shows the new game options when the "Create" button is clicked
    document.querySelector(".play-local").classList.remove("hidden");
    document.querySelector(".play-online").classList.remove("hidden");
    document.querySelector(".join-game").classList.add("hidden");
    document.querySelector(".create-game").classList.add("hidden");
});

join_button = document.querySelector(".join-game");
join_button.addEventListener("click", function (event) {
    event.preventDefault();    
    // Attempts to join a game with the provided game code
    const gameCode = document.querySelector("#join-game-code").value;
    // Do API stuff

});


join_button = document.querySelector(".play-local");
join_button.addEventListener("click", function () {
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


join_button = document.querySelector(".play-online");
join_button.addEventListener("click", function () {
    // makes a new blank game
    const state = EquationChicken.createState();
    EquationChickenRoom.saveState(state);

});

