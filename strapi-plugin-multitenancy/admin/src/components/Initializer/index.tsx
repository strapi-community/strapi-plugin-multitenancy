/**
 *
 * Initializer
 *
 */

import { useEffect, useRef } from 'react';
import { PLUGIN_ID } from '../../pluginId';

interface InitializerProps {
    setPlugin: (id: string) => void;
}

const Initializer = ({ setPlugin }: InitializerProps) => {
    const ref = useRef<(id: string) => void>(setPlugin);
    ref.current = setPlugin;

    useEffect(() => {
        ref.current(PLUGIN_ID);
    }, []);

    return null;
};

export default Initializer;
