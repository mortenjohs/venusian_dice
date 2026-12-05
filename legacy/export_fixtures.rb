# Records games played through the legacy Ruby GameManager as JSON, so the
# TypeScript port can be checked against it (tests/parity.test.ts).
#
# Usage, from the repo root: npm run fixtures
# (runs: cd legacy && ruby export_fixtures.rb > ../tests/fixtures/ruby-trace.json)
#
# Each step records the move, the faces the dice actually rolled (in order),
# and the state each player would see afterwards. The TypeScript test replays
# the same moves with those rolls and compares every state.

require 'json'
require 'stringio'
require './gamemanager.rb'

$rolls = []
class Dice
  alias_method :legacy_roll, :roll
  def roll
    $rolls << legacy_roll
    @side
  end
end

GAMES      = 20
MAX_STEPS  = 300
PLAYER_IDS = %w[A B]
ALL_MOVES  = [[:roll, nil], [:pass, nil], [:next, nil]] +
             %i[cow human chicken tanks deathray undecided].map { |f| [:keep, f] }

srand(20131211)
real_stdout = $stdout
$stdout = StringIO.new # silence the legacy code's puts

games = GAMES.times.map do
  gm = GameManager.new(PLAYER_IDS.map { |id| { id: id, player: Player.new(id) } })
  steps = []
  MAX_STEPS.times do
    break if gm.overall_score.any? { |_, score| score >= 25 }
    if rand < 0.15
      # Moves that may be invalid or come from the wrong player.
      player_id = PLAYER_IDS.sample
      move = ALL_MOVES.sample
    else
      player_id = gm.current_player.id
      move = gm.valid_moves(player_id).sample
    end
    $rolls = []
    gm.perform_move(player_id, move)
    steps << {
      player_id: player_id,
      move: move,
      rolls: $rolls,
      views: PLAYER_IDS.to_h { |id| [id, gm.state(id)] }
    }
  end
  { players: PLAYER_IDS, steps: steps }
end

$stdout = real_stdout
puts JSON.generate(games: games)
