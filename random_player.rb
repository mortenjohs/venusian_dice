class RandomPlayer
  def next_move game
    moves = game.valid_moves
    if moves.length > 1 && current_turn_score == 0 && @free_dice.length > 0
      moves.delete_if {|move| move[0] == :pass}
    end
    moves.sample
  end
end