require 'sinatra'
require 'json'

set :bind, '0.0.0.0'
set :port, '7654'

enable :sessions

require './gamemanager.rb'
require './monty_player.rb'

AI_DIFFICULTY = 9 # 2**n
AI_ID         =  "AI#{AI_DIFFICULTY}"
USER_ID       = "Player"

get '/roll' do
  session[:gamemanager].perform_move(USER_ID, [:roll, nil])
  JSON.pretty_generate(session[:gamemanager].state USER_ID)
end

get '/keep/:type' do |type|
  session[:gamemanager].perform_move(USER_ID, [:keep, type.to_sym])
  JSON.pretty_generate(session[:gamemanager].state USER_ID)
end 

get '/pass' do
  session[:gamemanager].perform_move(USER_ID, [:pass, nil])
  JSON.pretty_generate(session[:gamemanager].state USER_ID)
end

get '/next' do
  puts "next"
  move = session[:gamemanager].current_player.ai.next_move session[:gamemanager].game.copy_game_state
  puts move
  session[:gamemanager].perform_move(AI_ID, move)
  JSON.pretty_generate(session[:gamemanager].state USER_ID)
end

get '/new_game' do
  session[:gamemanager] = GameManager.new [{id: USER_ID, player: Player.new(USER_ID)}, {id: AI_ID, player: Player.new(AI_ID, MontyPlayer.new(2**AI_DIFFICULTY))} ]
  JSON.pretty_generate(session[:gamemanager].state USER_ID)
end

get '/state' do
  JSON.pretty_generate(session[:gamemanager].state USER_ID)
end
