class Dice
  LIVESTOCK = [:cow, :human, :chicken]
  SIDES = LIVESTOCK + [:tanks, :deathray, :deathray]
  SHORTHANDS = {:dr => :deathray, :co => :cow, :ch => :chicken, :hu => :human}
  @side = :undecided
  def roll
    @side = SIDES.sample
  end
  def result
    @side
  end
  def reset
    @side = :undecided
  end
  def set face
    @side = face if SIDES.include? face
  end
end

# require "pp"
# d = Dice.new
# test = []
# 100.times {test << d.roll}
# counts = Hash[test.group_by{|e| e}.map{|k,v| [k, v.length]}]
# pp counts