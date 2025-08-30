import React, { useState, useCallback, useEffect, useMemo, useRef, forwardRef, useImperativeHandle } from 'react';
import type { GameMode, Character, BattleMatchup, Attribute, CustomCharacter, Universe } from './types';
import { ATTRIBUTES } from './types';
import { Icons } from './constants';
import { INITIAL_CHARACTERS } from './initialCharacterData';
import { generateFusionName } from './services/geminiService';


// -- HELPER & UI COMPONENTS --

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const LoadingSpinner: React.FC = () => (
    <div className="flex justify-center items-center p-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-yellow-400"></div>
    </div>
);

const CharacterDisplay: React.FC<{ character: Character; small?: boolean, isWinner?: boolean, className?: string }> = ({ character, small = false, isWinner, className = '' }) => {
    
    const getUniverseBackgroundClass = (universe?: Universe) => {
        switch (universe) {
            case 'Marvel': return 'bg-char-marvel';
            case 'DC': return 'bg-char-dc';
            case 'Star Wars': return 'bg-char-starwars';
            case 'Anime': return 'bg-char-anime';
            case 'Custom': return 'bg-gradient-to-br from-purple-600 to-indigo-800';
            default: return 'bg-[#2c3e5a]';
        }
    };

    const getUniverseStyleClasses = (universe?: Universe) => {
        switch (universe) {
            case 'Marvel': return { line: 'bg-blue-600', text: 'text-white' };
            case 'DC': return { line: 'bg-red-600', text: 'text-white' };
            case 'Star Wars': return { line: 'bg-yellow-400', text: 'text-black' };
            case 'Anime': return { line: 'bg-orange-500', text: 'text-white' };
            case 'Custom': return { line: 'bg-yellow-400', text: 'text-black' };
            default: return { line: 'bg-red-600', text: 'text-white' };
        }
    };
    
    const backgroundClass = getUniverseBackgroundClass(character.universe);
    const { line: lineClass, text: textClass } = getUniverseStyleClasses(character.universe);
    
    const sizeClasses = small 
        ? 'w-full max-w-[12rem] h-16' 
        : 'w-full max-w-[15rem] h-20';
    const textClasses = small 
        ? 'text-lg sm:text-xl' 
        : 'text-xl sm:text-2xl';

    return (
        <div className={`${backgroundClass} border-4 rounded-lg shadow-lg grid place-items-center transition-all duration-300 overflow-hidden relative ${sizeClasses} ${isWinner ? 'border-yellow-400 scale-105 shadow-yellow-400/20' : 'border-black'} ${className}`}>
             <div className={`relative w-[calc(100%+8px)] py-1 ${lineClass} border-y-4 border-black transform -skew-y-3 grid place-items-center`}>
                 <h3 className={`font-['Bangers'] ${textClass} ${textClasses} tracking-wider text-center uppercase transform skew-y-3 whitespace-nowrap overflow-hidden text-ellipsis px-2`}>{character.name}</h3>
            </div>
        </div>
    );
};


// Fix: Add `style` prop to Button component to allow inline styling, resolving a type error.
const Button: React.FC<{ onClick: React.MouseEventHandler<HTMLButtonElement>; children: React.ReactNode; className?: string; disabled?: boolean; style?: React.CSSProperties }> = ({ onClick, children, className = '', disabled = false, style }) => (
    <button
        onClick={onClick}
        disabled={disabled}
        style={style}
        className={`bg-yellow-400 text-black font-['Bangers'] text-xl tracking-wider py-2 px-6 rounded-md border-2 border-black shadow-[4px_4px_0px_#000] hover:shadow-[2px_2px_0px_#000] hover:translate-x-[2px] hover:translate-y-[2px] active:shadow-[0px_0px_0px_#000] active:translate-x-[4px] active:translate-y-[4px] transition-all duration-150 disabled:bg-slate-600 disabled:shadow-none disabled:cursor-not-allowed disabled:text-slate-400 ${className}`}
    >
        {children}
    </button>
);

const BackButton: React.FC<{ onClick: () => void; children?: React.ReactNode }> = ({ onClick, children = "Main Menu" }) => (
    <Button onClick={onClick} className="bg-slate-700 text-white hover:bg-slate-600 mb-6 flex items-center !font-sans !text-base !tracking-normal">
        <Icons.Back />
        {children}
    </Button>
);


// -- WHEEL COMPONENT (REBUILT FOR ACCURACY & USER INTERACTION) --

// Define the shape of the functions we expose via the ref
type WheelHandle = {
  spin: () => void;
};

const Wheel = forwardRef<
  WheelHandle,
  { items: Character[]; onSpinEnd: (selectedItem: Character) => void }
>(({ items, onSpinEnd }, ref) => {
    const [isSpinning, setIsSpinning] = useState(false);
    const [selectedItem, setSelectedItem] = useState<Character | null>(null);
    const wheelRef = useRef<HTMLUListElement>(null);
    const containerRef = useRef<HTMLDivElement>(null); // Ref for the container

    const repeatedItems = useMemo(() => {
        const base = items.length > 0 ? items : [{ id: 'none', name: "No Characters Left", universe: 'Default' }];
        // Repeat the list 5 times to ensure smooth looping effect
        return Array(5).fill(base).flat();
    }, [items]);

    useImperativeHandle(ref, () => ({
        spin() {
            if (isSpinning || !wheelRef.current || !containerRef.current || items.length === 0) return;

            setIsSpinning(true);
            setSelectedItem(null); // Clear previous selection visually at the start of the spin
            const wheelElement = wheelRef.current;
            const containerElement = containerRef.current;
            const firstItemElement = wheelElement.querySelector('li');
            
            const containerHeight = containerElement.clientHeight;
            const itemHeight = firstItemElement ? firstItemElement.clientHeight : 56; // Default to h-14 -> 56px

            // Fisher-Yates shuffle to create a more random-feeling selection
            const shuffled = [...items];
            for (let i = shuffled.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
            }

            const winner = shuffled[0]; // Pick the first item from the shuffled list
            const winnerIndex = items.findIndex(item => item.id === winner.id); // Find its original index for animation
            
            const targetIndexInRepeatedList = (items.length * 2) + winnerIndex;
            const containerCenter = containerHeight / 2;
            const itemCenter = (targetIndexInRepeatedList * itemHeight) + (itemHeight / 2);
            
            const finalPosition = (containerCenter - itemCenter);

            wheelElement.style.transition = 'none';
            wheelElement.style.transform = 'translateY(0px)';
            
            wheelElement.getBoundingClientRect(); 

            // Use an ease-out curve for a smooth slowdown effect without snapping back
            wheelElement.style.transition = 'transform 5s cubic-bezier(0.23, 1, 0.32, 1)';
            wheelElement.style.transform = `translateY(${finalPosition}px)`;
            
            const handleTransitionEnd = () => {
                wheelElement.removeEventListener('transitionend', handleTransitionEnd);
                setSelectedItem(winner);
                setIsSpinning(false);
                setTimeout(() => onSpinEnd(winner), 1200); 
            };
            wheelElement.addEventListener('transitionend', handleTransitionEnd);
        }
    }));

    return (
        <div 
            ref={containerRef} 
            className="w-full h-64 sm:h-80 relative overflow-hidden"
            style={{ maskImage: 'linear-gradient(transparent, black 25%, black 75%, transparent)' }}
        >
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-14 sm:h-16 bg-yellow-500/10 border-y-4 border-yellow-400 rounded-lg shadow-lg pointer-events-none z-10"></div>
            
            <ul ref={wheelRef} className="absolute top-0 left-0 w-full" style={{ willChange: 'transform' }}>
                {repeatedItems.map((item, index) => (
                    <li 
                        key={`${item.id}-${index}`}
                        className={`h-14 sm:h-16 flex items-center justify-center text-3xl sm:text-4xl font-['Bangers'] text-center transition-all duration-500 ${!isSpinning && item.name === selectedItem?.name ? 'animate-winner-selected-text' : 'text-white'}`}
                    >
                        {item.name}
                    </li>
                ))}
            </ul>
        </div>
    );
});


// -- GENERATOR MODAL --
type GenerationState = {
    targetCount: number;
    characters: Character[];
    onComplete: (chars: Character[]) => void;
    prompt: string;
    onExit?: () => void;
    exclude?: Character[];
};

const GeneratorModal: React.FC<{
    state: GenerationState;
    onSpinEnd: (selectedItem: Character) => void;
    characterPool: Character[];
}> = ({ state, onSpinEnd, characterPool }) => {
    
    const [isSpinButtonDisabled, setIsSpinButtonDisabled] = useState(false);
    const wheelRef = useRef<WheelHandle>(null);

    const availableCharacters = useMemo(() => {
        const selectedNames = new Set(state.characters.map(c => c.name));
        const excludedNames = new Set(state.exclude?.map(c => c.name) ?? []);
        return characterPool.filter(char => !selectedNames.has(char.name) && !excludedNames.has(char.name));
    }, [state.characters, state.exclude, characterPool]);

    const handleSpinClick = () => {
        wheelRef.current?.spin();
        setIsSpinButtonDisabled(true);
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-80 flex flex-col justify-center items-center z-50 backdrop-blur-sm p-4">
             <div className="text-center mb-4">
                 <h2 className="text-4xl sm:text-5xl text-yellow-400 [text-shadow:3px_3px_0px_#000]">{state.prompt}</h2>
                 <p className="text-lg sm:text-xl text-slate-300 mt-2">
                     {`Generating character ${state.characters.length + 1} of ${state.targetCount}`}
                 </p>
             </div>
             <div className="w-full max-w-md flex flex-col items-center">
                <div className="w-full h-64 sm:h-80">
                    <Wheel
                        ref={wheelRef}
                        key={state.characters.length} 
                        items={availableCharacters}
                        onSpinEnd={(selectedItem) => {
                            onSpinEnd(selectedItem);
                            // Re-enable the spin button for the next round after a delay
                            setTimeout(() => setIsSpinButtonDisabled(false), 1300);
                        }}
                    />
                </div>
                <Button 
                    onClick={handleSpinClick} 
                    disabled={isSpinButtonDisabled || availableCharacters.length === 0}
                    className="w-full mt-6 text-2xl sm:text-3xl py-3"
                >
                    {isSpinButtonDisabled ? 'SPINNING...' : (availableCharacters.length === 0 ? 'NO CHARACTERS LEFT' : 'SPIN')}
                </Button>
                {state.onExit && (
                    <button onClick={state.onExit} className="mt-4 text-slate-400 hover:text-white transition-colors">
                        Exit & View Progress
                    </button>
                )}
            </div>
        </div>
    );
};


// -- GAME MODE COMPONENTS --

type StartGenerationFn = (
    targetCount: number,
    onComplete: (chars: Character[]) => void,
    prompt: string,
    onExit?: () => void,
    exclude?: Character[]
) => void;

const MainMenu: React.FC<{ 
    onSelectMode: (mode: GameMode) => void;
}> = ({ onSelectMode }) => {
    const menuItems = [
        { mode: 'FIVE_V_FIVE' as GameMode, title: '5v5 Battle', icon: <Icons.Swords />, description: "Two teams enter, one team wins!" },
        { mode: 'BLIND_RANK' as GameMode, title: 'Blind Rank', icon: <Icons.Ranking />, description: "Rank characters without seeing the full list." },
        { mode: 'KING_OF_THE_HILL' as GameMode, title: 'King of the Hill', icon: <Icons.Crown />, description: "A challenger approaches the king. Who wins?" },
        { mode: 'FUSION_ATTACKER' as GameMode, title: 'Fusion Attacker', icon: <Icons.Fusion />, description: "Fuse two characters to take on a team of five."},
        { mode: 'CHARACTER_BUILDER' as GameMode, title: 'Character Builder', icon: <Icons.Builder />, description: "Craft your own hero with AI-powered stats." },
    ];

    return (
        <div className="text-center">
            <h1 className="text-5xl sm:text-7xl text-yellow-400 [text-shadow:4px_4px_0px_#000] mb-4">Character Clash Arena</h1>
            <p className="text-slate-200 mb-8 sm:mb-12 text-lg">Select a game mode and let the battles begin!</p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 max-w-4xl mx-auto">
                {menuItems.map(item => (
                    <button key={item.mode} onClick={() => onSelectMode(item.mode)} className="bg-[#2c3e5a] p-4 sm:p-6 rounded-lg border-4 border-black text-left hover:border-yellow-400 hover:-translate-y-1 transition-all duration-300 shadow-lg flex items-center space-x-4 sm:space-x-6">
                        <div className="text-yellow-400">{item.icon}</div>
                        <div>
                            <h2 className="text-2xl sm:text-3xl text-white">{item.title}</h2>
                            <p className="text-slate-300 text-base">{item.description}</p>
                        </div>
                    </button>
                ))}
            </div>
        </div>
    );
};

const FiveVSFive: React.FC<{ onBack: () => void; startGeneration: StartGenerationFn; }> = ({ onBack, startGeneration }) => {
    const [teamA, setTeamA] = useState<Character[]>([]);
    const [teamB, setTeamB] = useState<Character[]>([]);
    const [winner, setWinner] = useState<'A' | 'B' | null>(null);

    const handleGenerateForTeam = (team: 'A' | 'B') => {
        const prompt = `Generating for Team ${team}`;
        const excludeList = [...teamA, ...teamB];

        startGeneration(1, (chars) => {
            const newChar: Character = chars[0];
            const setter = team === 'A' ? setTeamA : setTeamB;
            setter(prev => [...prev, newChar]);
        }, prompt, undefined, excludeList);
    };

    const handleSelectWinner = (winningTeam: 'A' | 'B') => {
        setWinner(winningTeam);
    };

    const handleReset = () => {
        setTeamA([]);
        setTeamB([]);
        setWinner(null);
    };

    const isBuildPhase = teamA.length < 5 || teamB.length < 5;
    const isDecisionPhase = teamA.length === 5 && teamB.length === 5 && !winner;
    const isGameOver = winner !== null;

    const TeamRoster: React.FC<{ teamName: string; characters: Character[]; isWinner?: boolean }> = ({ teamName, characters, isWinner = false }) => (
        <div className={`bg-[#2c3e5a] p-4 rounded-lg transition-all duration-500 border-4 ${isWinner ? 'border-yellow-400 shadow-lg shadow-yellow-400/20' : 'border-black'}`}>
            <h3 className="text-2xl sm:text-3xl text-center text-white mb-4">{teamName}</h3>
            <div className="flex flex-col items-center gap-3">
                {[...Array(5)].map((_, i) => (
                    characters[i] ? (
                        <CharacterDisplay key={characters[i].id} character={characters[i]} small />
                    ) : (
                        <div key={i} className="w-full max-w-[12rem] h-16 bg-slate-800/50 rounded-lg flex items-center justify-center text-slate-500 border-2 border-dashed border-slate-600">
                            Slot {i + 1}
                        </div>
                    )
                ))}
            </div>
        </div>
    );

    return (
        <div className="w-full">
            <BackButton onClick={onBack} />
            <h2 className="text-4xl sm:text-5xl text-center text-yellow-400 [text-shadow:3px_3px_0px_#000] mb-8">5v5 Battle</h2>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                <div className="md:col-span-5">
                   <TeamRoster teamName="Team A" characters={teamA} isWinner={winner === 'A'} />
                </div>
                
                <div className="md:col-span-2 flex flex-col items-center justify-start py-8 md:pt-24 gap-6 h-full order-first md:order-none my-4 md:my-0">
                    {isBuildPhase && (
                        <>
                            <Button onClick={() => handleGenerateForTeam('A')} disabled={teamA.length >= 5} className="w-full">
                                Spin for A
                            </Button>
                            <p className="font-['Bangers'] text-7xl sm:text-8xl text-red-600 [text-shadow:4px_4px_0px_#000] animate-pulse">VS</p>
                            <Button onClick={() => handleGenerateForTeam('B')} disabled={teamB.length >= 5} className="w-full">
                                Spin for B
                            </Button>
                        </>
                    )}
                    {isDecisionPhase && (
                        <div className="text-center">
                            <h3 className="text-3xl sm:text-4xl text-white mb-4">Who Wins?</h3>
                             <div className="flex flex-col gap-4">
                                <Button onClick={() => handleSelectWinner('A')} className="text-xl sm:text-2xl py-3 px-6 bg-blue-600 text-white hover:bg-blue-700">Team A</Button>
                                <Button onClick={() => handleSelectWinner('B')} className="text-xl sm:text-2xl py-3 px-6 bg-red-600 text-white hover:bg-red-700">Team B</Button>
                            </div>
                        </div>
                    )}
                     {isGameOver && (
                        <div className="text-center">
                            <h3 className="text-4xl sm:text-5xl text-yellow-400 mb-4 [text-shadow:3px_3px_0px_#000]">Team {winner} Wins!</h3>
                            <Button onClick={handleReset}>Play Again</Button>
                        </div>
                    )}
                </div>

                <div className="md:col-span-5">
                    <TeamRoster teamName="Team B" characters={teamB} isWinner={winner === 'B'} />
                </div>
            </div>
        </div>
    );
};


const BlindRank: React.FC<{ onBack: () => void; startGeneration: StartGenerationFn; }> = ({ onBack, startGeneration }) => {
    const [userRanking, setUserRanking] = useState<(Character | null)[]>(Array(10).fill(null));
    const [currentCharacter, setCurrentCharacter] = useState<Character | null>(null);
    const [charactersPlaced, setCharactersPlaced] = useState(0);

    const handleGenerate = useCallback(() => {
        const excludeList = userRanking.filter((c): c is Character => c !== null);
        if (currentCharacter) {
            excludeList.push(currentCharacter);
        }
        startGeneration(1, (chars) => {
            setCurrentCharacter(chars[0]);
        }, 'Generating a Challenger', undefined, excludeList);
    }, [startGeneration, userRanking, currentCharacter]);

    const handlePlaceCharacter = (index: number) => {
        if (!currentCharacter || userRanking[index] !== null) return;

        const newRanking = [...userRanking];
        newRanking[index] = currentCharacter;
        setUserRanking(newRanking);
        setCurrentCharacter(null);
        setCharactersPlaced(prev => prev + 1);
    };
    
    const handleReset = () => {
        setUserRanking(Array(10).fill(null));
        setCurrentCharacter(null);
        setCharactersPlaced(0);
    };
    
    const allCharactersPlaced = charactersPlaced === 10;

    return (
        <div className="w-full">
            <BackButton onClick={onBack} />
            <h2 className="text-4xl sm:text-5xl text-center text-yellow-400 [text-shadow:3px_3px_0px_#000] mb-2">True Blind Rank</h2>
            <p className="text-center text-slate-300 mb-6">Generate characters one by one and place them in your top 10 list.</p>

            <div className="flex flex-col items-center gap-4 mb-8 min-h-[10rem]">
                {currentCharacter ? (
                    <div className="text-center">
                        <h3 className="text-2xl sm:text-3xl text-white mb-2">Place This Character:</h3>
                        <CharacterDisplay character={currentCharacter} />
                    </div>
                ) : !allCharactersPlaced ? (
                    <Button onClick={handleGenerate} className="text-xl sm:text-2xl">
                        {charactersPlaced === 0 ? 'Generate First Character' : `Generate Character ${charactersPlaced + 1}/10`}
                    </Button>
                ) : (
                     <div className="text-center">
                        <h3 className="text-4xl sm:text-5xl text-yellow-400 mb-4 [text-shadow:3px_3px_0px_#000]">List Complete!</h3>
                         <Button onClick={handleReset}>Play Again</Button>
                    </div>
                )}
            </div>
            
            <div className="max-w-md mx-auto">
                <h3 className="text-2xl sm:text-3xl text-center text-white mb-4">Your Ranking</h3>
                <div className="space-y-2">
                    {userRanking.map((char, index) => (
                        <div key={index} className="flex items-center bg-[#2c3e5a] p-2 rounded-lg min-h-[4rem] border-2 border-black">
                            <span className="font-['Bangers'] text-2xl sm:text-3xl text-yellow-300 w-12 text-center">{index + 1}.</span>
                            {char ? (
                                <p className="flex-grow text-white font-semibold text-base sm:text-lg px-3">{char.name}</p>
                            ) : currentCharacter ? (
                                <button 
                                    onClick={() => handlePlaceCharacter(index)}
                                    className="w-full text-center font-['Bangers'] text-lg sm:text-xl text-black bg-yellow-600/50 hover:bg-yellow-600/80 rounded py-3 transition-colors"
                                >
                                    Place Here
                                </button>
                            ) : (
                                <div className="flex-grow h-full text-slate-500 text-center">...</div>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};


const KingOfTheHill: React.FC<{ onBack: () => void; startGeneration: StartGenerationFn; }> = ({ onBack, startGeneration }) => {
    type KotHStatus = 'setup' | 'ready' | 'fighting' | 'post-fight';
    type BattleResult = { winnerName: string; reason: string } | null;

    const [king, setKing] = useState<Character | null>(null);
    const [challenger, setChallenger] = useState<Character | null>(null);
    const [winStreak, setWinStreak] = useState(0);
    const [battleLog, setBattleLog] = useState<BattleMatchup[]>([]);
    const [status, setStatus] = useState<KotHStatus>('setup');
    const [battleResult, setBattleResult] = useState<BattleResult>(null);

    const victoryQuotes = [
      "The arena master has spoken, and the outcome is sealed.",
      "A clear display of superior power. The winner is undeniable.",
      "In a battle of titans, one stands victorious.",
      "Sometimes, it's not about the fight, but who the crowd (or the dev) likes more.",
      "The challenger has become the king!",
      "The king successfully defends the throne!",
      "Looks like they had the high ground.",
      "That one wasn't even close. A flawless victory.",
      "The victor was chosen by a cosmic coin flip. It landed on heads.",
      "By unanimous decision from a panel of one.",
      "Skill, power, and a little bit of luck. A winning combination.",
      "And that's the bottom line, 'cause the arena master said so!",
      "One rises, one falls. Such is the law of the arena.",
      "Let the records show this epic victory!",
      "They brought a knife to a... well, a much bigger knife fight.",
      "This outcome was foretold in the ancient code.",
      "I've seen enough, the winner is clear.",
    ];

    // Effect to automatically transition from post-fight back to ready state
    useEffect(() => {
        if (status === 'post-fight' && battleResult && king && challenger) {
            const timer = setTimeout(() => {
                const newMatchup: BattleMatchup = {
                    charA: king,
                    charB: challenger,
                    winnerName: battleResult.winnerName,
                    reason: battleResult.reason,
                };
                setBattleLog(prev => [newMatchup, ...prev]);

                if (battleResult.winnerName === king.name) {
                    setWinStreak(prev => prev + 1);
                } else {
                    setKing(challenger);
                    setWinStreak(1);
                }
                setChallenger(null);
                setBattleResult(null);
                setStatus('ready');
            }, 3000); // Wait for animations and reading time
            return () => clearTimeout(timer);
        }
    }, [status, battleResult, king, challenger]);

    const handleGenerateKing = () => {
        setKing(null);
        setChallenger(null);
        setWinStreak(0);
        setBattleLog([]);
        setBattleResult(null);
        setStatus('setup');

        startGeneration(1, (chars) => {
             const newKing: Character = chars[0];
             setKing(newKing);
             setStatus('ready');
        }, 'Generating The King');
    };
    
    const handleGenerateChallenger = () => {
        setChallenger(null);
        startGeneration(1, (chars) => {
             const newChallenger: Character = chars[0];
             setChallenger(newChallenger);
             setStatus('fighting');
        }, 'Generating Challenger', () => setStatus('ready'), king ? [king] : []);
    }

    const handleSelectWinner = (winner: 'king' | 'challenger') => {
        if (!king || !challenger) return;

        const winnerCharacter = winner === 'king' ? king : challenger;
        const randomQuote = victoryQuotes[Math.floor(Math.random() * victoryQuotes.length)];

        setBattleResult({
            winnerName: winnerCharacter.name,
            reason: randomQuote,
        });
        setStatus('post-fight');
    };

    const isWinner = (char: Character) => status === 'post-fight' && battleResult?.winnerName === char.name;
    const isLoser = (char: Character) => status === 'post-fight' && battleResult?.winnerName !== char.name;

    return (
        <div className="w-full">
            <BackButton onClick={onBack} />
            <h2 className="text-4xl sm:text-5xl text-center text-yellow-400 [text-shadow:3px_3px_0px_#000] mb-6">King of the Hill</h2>
            
            {status === 'setup' && (
                <div className="text-center">
                    <Button onClick={handleGenerateKing} className="text-xl sm:text-2xl">Generate The King</Button>
                </div>
            )}

            {king && status === 'ready' && (
                 <div className="flex flex-col items-center mb-8">
                     <h3 className="text-3xl sm:text-4xl text-yellow-400">The King</h3>
                     <CharacterDisplay character={king} />
                     <p className="text-2xl sm:text-3xl font-bold mt-2">Win Streak: {winStreak}</p>
                 </div>
            )}
            
            {status === 'ready' && king && (
                <div className="text-center mt-8 flex justify-center items-center gap-4">
                     <Button onClick={handleGenerateChallenger} className="text-xl sm:text-2xl py-3 px-6">
                        Next Challenger!
                     </Button>
                     <Button onClick={handleGenerateKing} className="bg-red-600 text-white hover:bg-red-700">
                        New Game
                     </Button>
                </div>
            )}

            {king && challenger && ['fighting', 'post-fight'].includes(status) && (
                <div className="my-8 text-center overflow-x-hidden">
                    <div className="flex flex-col md:flex-row justify-around items-center gap-8 md:gap-8 min-h-[32rem] md:h-64">
                        {/* King Character */}
                        <div className="flex flex-col items-center gap-3">
                            <h3 className="text-3xl sm:text-4xl text-yellow-400">The King</h3>
                            <CharacterDisplay character={king} className={`${isWinner(king) && 'animate-winner-pop'} ${isLoser(king) && 'animate-fly-off'}`} />
                        </div>
                        
                        {/* Center Content */}
                        <div className="flex flex-col items-center justify-center h-full px-4 order-first md:order-none">
                            {status === 'fighting' && (
                                <div className="flex flex-col items-center">
                                    <p className="font-['Bangers'] text-7xl sm:text-8xl md:text-9xl text-red-600 [text-shadow:4px_4px_0px_#000] animate-slam-down">VS</p>
                                    <div className="animate-fade-in-up" style={{ animationDelay: '0.5s' }}>
                                        <h4 className="text-2xl sm:text-3xl text-white mt-4 mb-2">Who Wins?</h4>
                                        <div className="flex flex-col sm:flex-row gap-4">
                                            <Button onClick={() => handleSelectWinner('king')} className="bg-yellow-500 text-black hover:bg-yellow-600 text-xl sm:text-2xl">King Wins</Button>
                                            <Button onClick={() => handleSelectWinner('challenger')} className="bg-blue-500 text-white hover:bg-blue-600 text-xl sm:text-2xl">Challenger Wins</Button>
                                        </div>
                                    </div>
                                </div>
                            )}
                            {status === 'post-fight' && battleResult && (
                                <div className="bg-black/50 p-4 rounded-lg max-w-sm animate-fade-in-up">
                                     <h4 className="text-xl sm:text-2xl text-yellow-300 mb-2">Victor: {battleResult.winnerName}</h4>
                                     <p className="text-slate-200">"{battleResult.reason}"</p>
                                </div>
                            )}
                        </div>

                        {/* Challenger Character */}
                        <div className="flex flex-col items-center gap-3">
                            <h3 className="text-3xl sm:text-4xl text-blue-400">Challenger</h3>
                            <CharacterDisplay character={challenger} className={`${isWinner(challenger) && 'animate-winner-pop'} ${isLoser(challenger) && 'animate-fly-off'}`} />
                        </div>
                    </div>
                </div>
            )}

            {battleLog.length > 0 && (
                <div className="mt-8 max-w-2xl mx-auto">
                    <h3 className="text-2xl sm:text-3xl text-center text-white mb-4">Battle History</h3>
                     <div className="space-y-3">
                        {battleLog.map((match, index) => (
                             <div key={index} className="bg-[#2c3e5a] p-3 rounded-lg border-2 border-black text-left">
                                 <p className="font-bold text-slate-300 text-base sm:text-lg">{match.charA.name} (King) vs {match.charB.name} (Challenger)</p>
                                 <p className="font-bold text-lg text-yellow-400 mt-1">Winner: {match.winnerName}</p>
                                 <p className="text-slate-400 italic">"{match.reason}"</p>
                             </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

const FusionAttacker: React.FC<{ onBack: () => void; startGeneration: StartGenerationFn; }> = ({ onBack, startGeneration }) => {
    const [fusionChars, setFusionChars] = useState<[Character, Character] | null>(null);
    const [fusionName, setFusionName] = useState<string | null>(null);
    const [defenders, setDefenders] = useState<Character[]>([]);
    const [isNaming, setIsNaming] = useState(false);
    const [winner, setWinner] = useState<'attacker' | 'defenders' | null>(null);

    const isSetupPhase = !fusionChars && !isNaming;
    const isDefenderPhase = !!fusionChars && !!fusionName && defenders.length === 0;
    const isDecisionPhase = !!fusionChars && !!fusionName && defenders.length === 5 && !winner;
    const isGameOver = !!winner;

    const handleGenerateFusion = () => {
        startGeneration(2, async (chars) => {
            if (chars.length < 2) return;
            const [charA, charB] = chars as [Character, Character];
            setFusionChars([charA, charB]);
            setIsNaming(true);
            try {
                const name = await generateFusionName(charA, charB);
                setFusionName(name);
            } finally {
                setIsNaming(false);
            }
        }, "Generate Fusion Characters");
    };

    const handleGenerateDefenders = () => {
        const excludeList = fusionChars ? [...fusionChars] : [];
        startGeneration(5, (chars) => {
            setDefenders(chars);
        }, "Generate 5 Defenders", undefined, excludeList);
    };

    const handleSelectWinner = (w: 'attacker' | 'defenders') => {
        setWinner(w);
    };

    const handleReset = () => {
        setFusionChars(null);
        setFusionName(null);
        setDefenders([]);
        setIsNaming(false);
        setWinner(null);
    };

    const FusionDisplay: React.FC<{ chars: [Character, Character]; name: string; isWinner: boolean }> = ({ chars, name, isWinner }) => (
        <div className={`flex flex-col items-center gap-2 sm:gap-4 transition-all duration-500 p-4 ${isWinner ? 'scale-105' : ''}`}>
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 items-center">
                <CharacterDisplay character={chars[0]} />
                <span className="text-2xl sm:text-4xl font-bold text-yellow-400 self-center">+</span>
                <CharacterDisplay character={chars[1]} />
            </div>
            <div className="text-4xl sm:text-5xl text-white font-['Bangers'] animate-pulse">↓</div>
            <div className={`bg-gradient-to-br from-purple-700 to-indigo-900 border-4 rounded-lg shadow-lg flex items-center justify-center transition-all duration-300 w-full max-w-sm sm:max-w-lg h-24 relative p-2 ${isWinner ? 'border-yellow-400 shadow-lg shadow-yellow-400/20' : 'border-black'}`}>
                <h3 className="font-['Bangers'] text-white text-3xl sm:text-4xl tracking-wider text-center uppercase" style={{ textShadow: '3px 3px 0px #000' }}>{name}</h3>
            </div>
        </div>
    );

    const DefendersDisplay: React.FC<{ chars: Character[]; isWinner: boolean }> = ({ chars, isWinner }) => (
        <div className={`bg-[#2c3e5a] p-4 rounded-lg transition-all duration-500 border-4 ${isWinner ? 'border-yellow-400 shadow-lg shadow-yellow-400/20' : 'border-black'}`}>
            <h3 className="text-2xl sm:text-3xl text-center text-white mb-4">The Defenders</h3>
            <div className="grid grid-cols-1 gap-3">
                {chars.map(char => <CharacterDisplay key={char.id} character={char} small />)}
            </div>
        </div>
    );

    return (
        <div className="w-full">
            <BackButton onClick={onBack} />
            <h2 className="text-4xl sm:text-5xl text-center text-yellow-400 [text-shadow:3px_3px_0px_#000] mb-8">Fusion Attacker</h2>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start min-h-[70vh]">
                <div className="md:col-span-5 flex flex-col items-center justify-center h-full">
                    {fusionChars && fusionName && (
                        <div className="animate-fade-in-up">
                            <FusionDisplay chars={fusionChars} name={fusionName} isWinner={winner === 'attacker'} />
                        </div>
                    )}
                    {isNaming && !fusionName && (
                        <div className="text-center">
                            <LoadingSpinner />
                            <p className="text-yellow-400 text-lg mt-2">Forging a new warrior...</p>
                        </div>
                    )}
                </div>

                <div className="md:col-span-2 flex flex-col items-center justify-center gap-6 h-full py-8 md:pt-16 my-4 md:my-0 order-first md:order-none">
                    {isSetupPhase && <Button onClick={handleGenerateFusion} className="animate-fade-in-up">Generate Fusion Attacker</Button>}
                    {isDefenderPhase && <Button onClick={handleGenerateDefenders} className="animate-fade-in-up">Generate Defenders</Button>}

                    {(isDecisionPhase || isGameOver) && <p className="font-['Bangers'] text-7xl sm:text-8xl text-red-600 [text-shadow:4px_4px_0px_#000]">VS</p>}

                    {isDecisionPhase && (
                        <div className="text-center animate-fade-in-up">
                            <h3 className="text-3xl sm:text-4xl text-white mb-4">Who Wins?</h3>
                            <div className="flex flex-col gap-4">
                                <Button onClick={() => handleSelectWinner('attacker')} className="text-xl sm:text-2xl py-3 px-6 bg-purple-600 text-white hover:bg-purple-700">Attacker Wins</Button>
                                <Button onClick={() => handleSelectWinner('defenders')} className="text-xl sm:text-2xl py-3 px-6 bg-green-600 text-white hover:bg-green-700">Defenders Win</Button>
                            </div>
                        </div>
                    )}

                    {isGameOver && (
                        <div className="text-center animate-fade-in-up">
                            <h3 className="text-4xl sm:text-5xl text-yellow-400 mb-4 [text-shadow:3px_3px_0px_#000]">{winner === 'attacker' ? 'Attacker' : 'Defenders'} Win!</h3>
                            <Button onClick={handleReset}>Play Again</Button>
                        </div>
                    )}
                </div>

                <div className="md:col-span-5 flex flex-col items-center justify-center h-full">
                    {defenders.length > 0 && (
                        <div className="animate-fade-in-up">
                            <DefendersDisplay chars={defenders} isWinner={winner === 'defenders'} />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

const CharacterBuilder: React.FC<{ onBack: () => void; characters: Character[]; onAddCharacter: (char: Omit<Character, 'id'>) => void; }> = ({ onBack, characters, onAddCharacter }) => {
    const initialCharacter = ATTRIBUTES.reduce((acc, attr) => ({...acc, [attr]: ''}), {}) as CustomCharacter;
    
    const [builderMode, setBuilderMode] = useState<'SELECT' | 'ATTRIBUTE' | 'ASSIGN'>('SELECT');
    const [customChar, setCustomChar] = useState<CustomCharacter>(initialCharacter);
    const [characterName, setCharacterName] = useState('');
    const [saveSuccess, setSaveSuccess] = useState(false);
    
    // State for ATTRIBUTE mode
    const [isGenerating, setIsGenerating] = useState(false);
    const [inspirationTarget, setInspirationTarget] = useState<Attribute | null>(null);

    // State for ASSIGN mode
    const [spunCharacter, setSpunCharacter] = useState<Character | null>(null);
    const [isSpinning, setIsSpinning] = useState(false);

    const [isSpinButtonDisabled, setIsSpinButtonDisabled] = useState(false);
    const wheelRef = useRef<WheelHandle>(null);

    const handleReset = useCallback(() => {
        setCustomChar(initialCharacter);
        setSpunCharacter(null);
        setIsSpinning(false);
        setIsGenerating(false);
        setInspirationTarget(null);
        setCharacterName('');
        setSaveSuccess(false);
    }, [initialCharacter]);
    
    // --- ATTRIBUTE MODE LOGIC ---
    const startAttributeGeneration = (attribute: Attribute) => {
        setInspirationTarget(attribute);
        setIsGenerating(true);
        setIsSpinButtonDisabled(false); 
    };
    
    const onAttributeWheelSpinEnd = (selectedItem: Character) => {
        if (!inspirationTarget) return;
        setCustomChar(prev => ({...prev, [inspirationTarget]: selectedItem.name}));
        setIsGenerating(false);
        setInspirationTarget(null);
        setTimeout(() => setIsSpinButtonDisabled(false), 500);
    };

    // --- ASSIGN MODE LOGIC ---
    const startAssignGeneration = () => {
        setIsSpinning(true);
        setIsSpinButtonDisabled(false);
    };

    const onAssignWheelSpinEnd = (selectedItem: Character) => {
        setSpunCharacter(selectedItem);
        setIsSpinning(false);
        setTimeout(() => setIsSpinButtonDisabled(false), 500);
    };
    
    const handleAssignCharacter = (attr: Attribute) => {
        if (!spunCharacter) return;
        setCustomChar(prev => ({ ...prev, [attr]: spunCharacter.name }));
        setSpunCharacter(null);
    };

    const isReadyToSave = useMemo(() => {
        return ATTRIBUTES.every(attr => customChar[attr] !== '') && characterName.trim() !== '';
    }, [customChar, characterName]);

    const handleSaveCharacter = () => {
        if (!isReadyToSave) return;
        onAddCharacter({
            name: characterName,
            universe: 'Custom',
        });
        setSaveSuccess(true);
        setTimeout(() => {
            handleReset();
        }, 2000); // Reset after 2 seconds
    };


    // --- COMMON LOGIC ---
    const handleSpinClick = () => {
        wheelRef.current?.spin();
        setIsSpinButtonDisabled(true);
    };
    
    const handleInputChange = (attr: Attribute, value: string) => {
        setCustomChar(prev => ({...prev, [attr]: value}));
    };

    const renderModal = () => {
        let promptText = '';
        let onSpinEndFn: (char: Character) => void;

        if (isGenerating && inspirationTarget) {
            promptText = `Inspiration for: ${inspirationTarget}`;
            onSpinEndFn = onAttributeWheelSpinEnd;
        } else if (isSpinning) {
            promptText = 'Spin for a character to assign';
            onSpinEndFn = onAssignWheelSpinEnd;
        } else {
            return null;
        }

        return (
            <div className="fixed inset-0 bg-black bg-opacity-80 flex flex-col justify-center items-center z-50 backdrop-blur-sm p-4">
                <div className="text-center mb-4">
                    <h2 className="text-4xl sm:text-5xl text-yellow-400 [text-shadow:3px_3px_0px_#000]">{promptText}</h2>
                </div>
                <div className="w-full max-w-md">
                    <div className="h-64 sm:h-80">
                        <Wheel 
                           ref={wheelRef}
                           items={characters} 
                           onSpinEnd={onSpinEndFn}
                        />
                    </div>
                    <Button 
                       onClick={handleSpinClick} 
                       disabled={isSpinButtonDisabled}
                       className="w-full mt-6 text-2xl sm:text-3xl py-3"
                    >
                        {isSpinButtonDisabled ? 'SPINNING...' : 'SPIN'}
                    </Button>
                    <button onClick={() => { setIsGenerating(false); setIsSpinning(false); }} className="mt-4 text-slate-400 hover:text-white transition-colors">
                        Cancel
                    </button>
                </div>
            </div>
        );
    };

    if (builderMode === 'SELECT') {
        return (
            <div className="w-full max-w-4xl mx-auto">
                <BackButton onClick={onBack} />
                <h2 className="text-4xl sm:text-5xl text-center text-yellow-400 [text-shadow:3px_3px_0px_#000] mb-8">Choose Your Build Method</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                     <button onClick={() => { handleReset(); setBuilderMode('ATTRIBUTE'); }} className="bg-[#2c3e5a] p-6 rounded-lg border-4 border-black text-left hover:border-yellow-400 hover:-translate-y-1 transition-all duration-300 shadow-lg flex items-start space-x-6">
                        <div className="text-yellow-400"><Icons.Builder /></div>
                        <div>
                            <h3 className="text-2xl sm:text-3xl text-white">Attribute by Attribute</h3>
                            <p className="text-slate-300 text-base mt-2">Generate inspiration for each stat individually. The classic way to build.</p>
                        </div>
                    </button>
                     <button onClick={() => { handleReset(); setBuilderMode('ASSIGN'); }} className="bg-[#2c3e5a] p-6 rounded-lg border-4 border-black text-left hover:border-yellow-400 hover:-translate-y-1 transition-all duration-300 shadow-lg flex items-start space-x-6">
                         <div className="text-yellow-400"><Icons.Swords /></div>
                        <div>
                            <h3 className="text-2xl sm:text-3xl text-white">Assign a Character</h3>
                            <p className="text-slate-300 text-base mt-2">Spin for a random character and assign their power to any open stat slot.</p>
                        </div>
                    </button>
                </div>
            </div>
        );
    }
    
    return (
        <div className="w-full max-w-3xl mx-auto">
            {renderModal()}
            <BackButton onClick={() => setBuilderMode('SELECT')} children="Back to Builder Select" />
            <h2 className="text-4xl sm:text-5xl text-center text-yellow-400 [text-shadow:3px_3px_0px_#000] mb-6">
                {builderMode === 'ATTRIBUTE' ? 'Build: Attribute by Attribute' : 'Build: Assign a Character'}
            </h2>
            
            {builderMode === 'ASSIGN' && (
                <div className="text-center mb-6 min-h-[14rem] flex flex-col justify-center items-center">
                    {spunCharacter ? (
                        <>
                            <h3 className="text-2xl sm:text-3xl text-white mb-2">Assign this character:</h3>
                            <CharacterDisplay character={spunCharacter} />
                        </>
                    ) : (
                        <div className="flex flex-col items-center gap-4">
                            <h3 className="text-xl sm:text-2xl text-slate-300">Spin the wheel to get your next character.</h3>
                            <Button onClick={startAssignGeneration} disabled={isSpinning || isReadyToSave} className="text-xl sm:text-2xl py-3">
                                {isReadyToSave ? 'All Slots Filled' : 'Spin for Character'}
                            </Button>
                        </div>
                    )}
                </div>
            )}

            <div className="bg-[#2c3e5a] rounded-lg p-4 sm:p-6 space-y-4 border-4 border-black">
                {ATTRIBUTES.map(attr => (
                    <div key={attr}>
                        <label className="font-['Bangers'] text-xl sm:text-2xl text-white block mb-1 tracking-wide">{attr}</label>
                        <div className="flex gap-2">
                             <input 
                                type="text"
                                value={customChar[attr]}
                                onChange={(e) => handleInputChange(attr, e.target.value)}
                                readOnly={builderMode === 'ASSIGN'}
                                className={`flex-grow bg-slate-800 p-2 rounded border-2 border-black text-white focus:outline-none focus:ring-2 focus:ring-yellow-400 ${builderMode === 'ASSIGN' ? 'cursor-default' : ''}`}
                             />
                             {builderMode === 'ATTRIBUTE' && (
                                <Button onClick={() => startAttributeGeneration(attr)} disabled={isGenerating}>
                                    {isGenerating && inspirationTarget === attr ? '...' : '✨ Gen'}
                                 </Button>
                             )}
                             {builderMode === 'ASSIGN' && spunCharacter && !customChar[attr] && (
                                <Button onClick={() => handleAssignCharacter(attr)}>
                                    Place Here
                                </Button>
                             )}
                        </div>
                    </div>
                ))}
            </div>
             <div className="mt-8 bg-[#2c3e5a] p-4 sm:p-6 rounded-lg border-4 border-yellow-500 shadow-lg">
                <h3 className="text-2xl sm:text-3xl text-yellow-300 mb-2">Your Custom Character</h3>
                <div className="mb-4">
                    <label className="font-['Bangers'] text-xl sm:text-2xl text-white block mb-1 tracking-wide">Character Name</label>
                    <input 
                        type="text"
                        value={characterName}
                        onChange={(e) => setCharacterName(e.target.value)}
                        placeholder="Enter a cool name..."
                        className="w-full bg-slate-800 p-2 rounded border-2 border-black text-white focus:outline-none focus:ring-2 focus:ring-yellow-400"
                        disabled={saveSuccess}
                    />
                </div>
                <div className="flex items-center gap-4 mb-4">
                    <Button onClick={handleReset} className="bg-red-600 text-white text-sm py-1 px-3 hover:bg-red-700">Reset Build</Button>
                    <Button onClick={handleSaveCharacter} disabled={!isReadyToSave || saveSuccess} className="text-sm py-1 px-3">
                        {saveSuccess ? 'Saved!' : 'Save to Roster'}
                    </Button>
                </div>
                {saveSuccess && <p className="text-green-400 font-bold animate-pulse">Character saved! Returning to builder...</p>}
                <ul className="list-disc list-inside space-y-2 text-slate-300 mt-4">
                    {ATTRIBUTES.map(attr => (
                        <li key={attr}><strong className="text-white font-bold">{attr}:</strong> {customChar[attr] || '...'}</li>
                    ))}
                </ul>
            </div>
        </div>
    );
};

// -- MAIN APP COMPONENT --

export default function App() {
    const [gameMode, setGameMode] = useState<GameMode>('MENU');
    const [generationState, setGenerationState] = useState<GenerationState | null>(null);
    const [characters, setCharacters] = useState<Character[]>(() =>
        INITIAL_CHARACTERS.map(c => ({ ...c, id: self.crypto.randomUUID() }))
    );

    const startGeneration: StartGenerationFn = (targetCount, onComplete, prompt, onExit, exclude = []) => {
        setGenerationState({
            targetCount,
            onComplete,
            prompt,
            characters: [],
            onExit: onExit ? onExit : () => setGenerationState(null),
            exclude,
        });
    };

    const handleGenerationStep = (newCharacterData: Character) => {
        if (!generationState) return;

        const newCharacter: Character = { ...newCharacterData, id: self.crypto.randomUUID() };
        const updatedCharacters = [...generationState.characters, newCharacter];

        if (updatedCharacters.length >= generationState.targetCount) {
            generationState.onComplete(updatedCharacters);
            setGenerationState(null); // End generation
        } else {
            setGenerationState(prev => prev ? { ...prev, characters: updatedCharacters } : null);
        }
    };

    const handleAddCharacter = (charData: Omit<Character, 'id'>) => {
        const newCharacter = { ...charData, id: self.crypto.randomUUID() };
        setCharacters(prev => [newCharacter, ...prev]);
    };

    const renderGameMode = () => {
        switch (gameMode) {
            case 'MENU':
                return <MainMenu 
                    onSelectMode={setGameMode} 
                    />;
            case 'FIVE_V_FIVE':
                return <FiveVSFive onBack={() => setGameMode('MENU')} startGeneration={startGeneration} />;
            case 'BLIND_RANK':
                 return <BlindRank onBack={() => setGameMode('MENU')} startGeneration={startGeneration} />;
            case 'KING_OF_THE_HILL':
                 return <KingOfTheHill onBack={() => setGameMode('MENU')} startGeneration={startGeneration} />;
            case 'FUSION_ATTACKER':
                return <FusionAttacker onBack={() => setGameMode('MENU')} startGeneration={startGeneration} />;
            case 'CHARACTER_BUILDER':
                 return <CharacterBuilder onBack={() => setGameMode('MENU')} characters={characters} onAddCharacter={handleAddCharacter} />;
            default:
                return <MainMenu 
                    onSelectMode={setGameMode}
                 />;
        }
    };

    return (
        <main className="min-h-screen text-white p-4 sm:p-8 flex flex-col items-center">
            <div className="w-full max-w-7xl">
                {renderGameMode()}
            </div>
            {generationState && (
                <GeneratorModal 
                    state={generationState}
                    onSpinEnd={handleGenerationStep}
                    characterPool={characters}
                />
            )}
        </main>
    );
}